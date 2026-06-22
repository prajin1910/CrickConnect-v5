import express from 'express';
import cors from 'cors';
import { MongoClient, ObjectId } from 'mongodb';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'crickconnect_local_secret_key_12345';
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017';
const DB_NAME = 'cricket_connect';

app.use(cors());
app.use(express.json());

// Setup static files serving for uploaded files
const publicDir = path.join(__dirname, 'public');
const uploadDir = path.join(publicDir, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

let db;
let client;

// Connect to MongoDB
async function connectDB() {
  try {
    client = new MongoClient(MONGO_URI);
    await client.connect();
    db = client.db(DB_NAME);
    console.log(`Connected to MongoDB: ${DB_NAME}`);

    // Seed admin user
    const adminEmail = 'admin@cricket.com';
    const adminExists = await db.collection('users').findOne({ email: adminEmail });
    if (!adminExists) {
      const hashedPassword = await bcrypt.hash('prajin@cricket', 10);
      const adminDoc = {
        id: '',
        email: adminEmail,
        password: hashedPassword,
        full_name: 'System Admin',
        username: 'admin',
        role: 'admin',
        otp: null,
        created_date: new Date().toISOString()
      };
      const result = await db.collection('users').insertOne(adminDoc);
      adminDoc._id = result.insertedId;
      adminDoc.id = result.insertedId.toString();
      await db.collection('users').updateOne({ _id: result.insertedId }, { $set: { id: adminDoc.id } });
      console.log('Seeded admin user');
    }

  } catch (error) {
    console.error('Failed to connect to MongoDB', error);
    process.exit(1);
  }
}
connectDB();

// --- EMAIL CONFIGURATION ---
const EMAIL_USER = process.env.EMAIL_USER || 'saiarun0109@gmail.com';
const EMAIL_PASS = process.env.EMAIL_PASS || 'dvjd kstx farq jjnl';
let transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: EMAIL_USER,
    pass: EMAIL_PASS
  }
});
console.log('Gmail SMTP transporter configured.');

async function sendOtpEmail(email, otpCode) {
  if (!transporter) return;
  try {
    const htmlTemplate = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 10px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #0f172a; margin: 0;">Cricket Connect</h2>
        </div>
        <div style="padding: 20px; background-color: #f8fafc; border-radius: 8px;">
          <h3 style="color: #334155; margin-top: 0;">Verify Your Email Address</h3>
          <p style="color: #475569; font-size: 16px; line-height: 1.5;">Thank you for registering with Cricket Connect. Please use the following One-Time Password (OTP) to complete your registration:</p>
          <div style="text-align: center; margin: 30px 0;">
            <span style="display: inline-block; padding: 15px 30px; font-size: 24px; font-weight: bold; letter-spacing: 5px; color: #ffffff; background-color: #2563eb; border-radius: 6px;">${otpCode}</span>
          </div>
          <p style="color: #475569; font-size: 14px; margin-bottom: 0;">This code is valid for a limited time. If you didn't request this code, you can safely ignore this email.</p>
        </div>
        <div style="text-align: center; margin-top: 20px; color: #94a3b8; font-size: 12px;">
          &copy; ${new Date().getFullYear()} Cricket Connect. All rights reserved.
        </div>
      </div>
    `;

    const info = await transporter.sendMail({
      from: `"Cricket Connect" <${EMAIL_USER}>`,
      to: email,
      subject: "Your Cricket Connect OTP Verification Code",
      text: `Your verification code is: ${otpCode}`,
      html: htmlTemplate
    });
    console.log("Message sent: %s", info.messageId);
  } catch (err) {
    console.error("Failed to send email:", err);
  }
}

// SSE Clients for real-time subscriptions
let sseClients = [];

function broadcast(entityName, data) {
  const payload = JSON.stringify({ data });
  sseClients.forEach(client => {
    if (client.entityName === entityName) {
      client.res.write(`data: ${payload}\n\n`);
    }
  });
}

// Authentication Middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    req.user = null;
    return next();
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      req.user = null;
      return next();
    }
    req.user = user;
    next();
  });
}

// Strictly require auth helper
function requireAuth(req, res, next) {
  authenticateToken(req, res, () => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    next();
  });
}

// --- AUTHENTICATION ENDPOINTS ---

// Register User
app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  try {
    const collection = db.collection('users');
    const existing = await collection.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userCount = await collection.countDocuments();
    const role = (userCount === 0 || email.toLowerCase().includes('admin')) ? 'admin' : 'user';
    const username = email.split('@')[0];

    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    const userDoc = {
      _id: new ObjectId(),
      id: '',
      email: email.toLowerCase(),
      password: hashedPassword,
      full_name: username,
      username: username,
      role: role,
      otp: otp,
      created_date: new Date().toISOString()
    };
    userDoc.id = userDoc._id.toString();

    await collection.insertOne(userDoc);
    await sendOtpEmail(userDoc.email, otp);
    res.json({ message: 'Registration successful. Check your email for the OTP.' });
  } catch (error) {
    console.error('Registration error', error);
    res.status(500).json({ message: 'Registration failed' });
  }
});

// Verify OTP
app.post('/api/auth/verify-otp', async (req, res) => {
  const { email, otpCode } = req.body;
  if (!email || !otpCode) {
    return res.status(400).json({ message: 'Email and verification code are required' });
  }

  try {
    const collection = db.collection('users');
    const user = await collection.findOne({ email: email.toLowerCase() });

    if (!user || user.otp !== otpCode) {
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    const { password, otp, ...safeUser } = user;
    res.json({ access_token: token, user: safeUser });
  } catch (error) {
    console.error('OTP verification error', error);
    res.status(500).json({ message: 'Verification failed' });
  }
});

// Resend OTP
app.post('/api/auth/resend-otp', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ message: 'Email required' });

  try {
    const collection = db.collection('users');
    const user = await collection.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(404).json({ message: 'User not found' });

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    await collection.updateOne({ _id: user._id }, { $set: { otp } });

    await sendOtpEmail(user.email, otp);
    res.json({ message: 'Verification code resent. Check your email.' });
  } catch (error) {
    console.error('Resend OTP error', error);
    res.status(500).json({ message: 'Failed to resend OTP' });
  }
});

// Login User
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  try {
    const collection = db.collection('users');
    const user = await collection.findOne({ email: email.toLowerCase() });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    const { password: _, otp: __, ...safeUser } = user;
    res.json({ access_token: token, user: safeUser });
  } catch (error) {
    console.error('Login error', error);
    res.status(500).json({ message: 'Login failed' });
  }
});

// Get Current User (Me)
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  try {
    const user = await db.collection('users').findOne({ id: req.user.id });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const { password, otp, ...safeUser } = user;
    res.json(safeUser);
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Reset Password Request — sends OTP to user's email
app.post('/api/auth/reset-password-request', async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: 'Email is required' });
  }
  try {
    const user = await db.collection('users').findOne({ email: email.toLowerCase().trim() });
    // Always return success to avoid email enumeration attacks
    if (!user) {
      return res.json({ message: 'If an account exists, a reset code has been sent.' });
    }
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    await db.collection('users').updateOne(
      { id: user.id },
      { $set: { reset_otp: otpCode, reset_otp_expiry: otpExpiry } }
    );
    // Send reset OTP email
    if (transporter) {
      try {
        const htmlTemplate = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 10px; background-color: #ffffff;">
            <div style="text-align: center; margin-bottom: 20px;">
              <h2 style="color: #0f172a; margin: 0;">Cricket Connect</h2>
            </div>
            <div style="padding: 20px; background-color: #f8fafc; border-radius: 8px;">
              <h3 style="color: #334155; margin-top: 0;">Password Reset Request</h3>
              <p style="color: #475569; font-size: 16px; line-height: 1.5;">Use the following OTP code to reset your password:</p>
              <div style="text-align: center; margin: 30px 0;">
                <span style="display: inline-block; padding: 15px 30px; font-size: 24px; font-weight: bold; letter-spacing: 5px; color: #ffffff; background-color: #dc2626; border-radius: 6px;">${otpCode}</span>
              </div>
              <p style="color: #475569; font-size: 14px; margin-bottom: 0;">This code expires in 10 minutes. If you didn't request this, you can safely ignore this email.</p>
            </div>
            <div style="text-align: center; margin-top: 20px; color: #94a3b8; font-size: 12px;">
              &copy; ${new Date().getFullYear()} Cricket Connect. All rights reserved.
            </div>
          </div>
        `;
        await transporter.sendMail({
          from: `"Cricket Connect" <${EMAIL_USER}>`,
          to: email,
          subject: 'Cricket Connect — Password Reset Code',
          text: `Your password reset code is: ${otpCode}. It expires in 10 minutes.`,
          html: htmlTemplate
        });
      } catch (emailErr) {
        console.error('Failed to send reset email:', emailErr);
      }
    }
    res.json({ message: 'If an account exists, a reset code has been sent.' });
  } catch (error) {
    console.error('Reset password request error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Reset Password — verify OTP and set new password
app.post('/api/auth/reset-password', async (req, res) => {
  const { email, otp, newPassword } = req.body;
  if (!email || !otp || !newPassword) {
    return res.status(400).json({ message: 'Email, OTP, and new password are required' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }
  try {
    const user = await db.collection('users').findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(400).json({ message: 'Invalid email or OTP' });
    }
    if (!user.reset_otp || user.reset_otp !== otp) {
      return res.status(400).json({ message: 'Invalid OTP code' });
    }
    if (user.reset_otp_expiry && new Date(user.reset_otp_expiry) < new Date()) {
      return res.status(400).json({ message: 'OTP has expired. Please request a new one.' });
    }
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await db.collection('users').updateOne(
      { id: user.id },
      { $set: { password: hashedPassword }, $unset: { reset_otp: '', reset_otp_expiry: '' } }
    );
    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// --- FILE UPLOAD ENDPOINT ---

app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded' });
  }
  const fileUrl = `/uploads/${req.file.filename}`;
  res.json({ file_url: fileUrl });
});

// --- SSE SUBSCRIPTION ENDPOINT ---

app.get('/api/entities/:entityName/subscribe', (req, res) => {
  const { entityName } = req.params;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const client = {
    entityName,
    res
  };
  sseClients.push(client);

  req.on('close', () => {
    sseClients = sseClients.filter(c => c !== client);
  });
});

// --- GENERIC ENTITY ENDPOINTS ---

// Query Entities
app.post('/api/entities/:entityName/query', authenticateToken, async (req, res) => {
  const { entityName } = req.params;
  const { filter, sort, limit, offset } = req.body;

  const actualCollection = entityName === 'User' ? 'users' : entityName;

  try {
    const collection = db.collection(actualCollection);
    let mongoQuery = filter || {};

    // Normalize filter values if they look like regex or objects
    let cursor = collection.find(mongoQuery);

    if (sort) {
      const sortObj = {};
      const isDesc = sort.startsWith('-');
      const fieldName = isDesc ? sort.substring(1) : sort;
      sortObj[fieldName] = isDesc ? -1 : 1;
      cursor = cursor.sort(sortObj);
    } else {
      cursor = cursor.sort({ created_date: -1 });
    }

    if (offset) {
      cursor = cursor.skip(parseInt(offset));
    }
    if (limit) {
      cursor = cursor.limit(parseInt(limit));
    }

    const results = await cursor.toArray();

    const mapped = results.map(doc => {
      const { password, otp, ...safeDoc } = doc;
      safeDoc.id = doc._id.toString();
      return safeDoc;
    });

    res.json(mapped);
  } catch (error) {
    console.error(`Query failed for entity ${entityName}`, error);
    res.status(500).json({ message: `Query failed for entity ${entityName}` });
  }
});

// Get Single Entity
app.get('/api/entities/:entityName/:id', authenticateToken, async (req, res) => {
  const { entityName, id } = req.params;
  const actualCollection = entityName === 'User' ? 'users' : entityName;

  try {
    const collection = db.collection(actualCollection);
    let doc;
    if (ObjectId.isValid(id)) {
      doc = await collection.findOne({ $or: [{ _id: new ObjectId(id) }, { id: id }] });
    } else {
      doc = await collection.findOne({ id: id });
    }

    if (!doc) {
      return res.status(404).json({ message: `${entityName} not found` });
    }

    const { password, otp, ...safeDoc } = doc;
    safeDoc.id = doc._id.toString();
    res.json(safeDoc);
  } catch (error) {
    res.status(500).json({ message: 'Fetch failed' });
  }
});

// Create Entity
app.post('/api/entities/:entityName', authenticateToken, async (req, res) => {
  const { entityName } = req.params;
  const actualCollection = entityName === 'User' ? 'users' : entityName;

  try {
    const collection = db.collection(actualCollection);
    const docData = req.body;

    const _id = new ObjectId();
    docData._id = _id;
    docData.id = _id.toString();
    docData.created_date = new Date().toISOString();

    if (req.user) {
      docData.created_by_id = req.user.id;
    }

    await collection.insertOne(docData);

    // Sync Profile display_name to User full_name
    if (entityName === 'Profile' && docData.display_name && req.user) {
      await db.collection('users').updateOne(
        { id: req.user.id },
        { $set: { full_name: docData.display_name } }
      );
    }

    const { password, otp, ...safeDoc } = docData;
    broadcast(entityName, safeDoc);
    res.status(201).json(safeDoc);
  } catch (error) {
    console.error(`Creation failed for entity ${entityName}`, error);
    res.status(500).json({ message: 'Creation failed' });
  }
});

// Update Entity
app.put('/api/entities/:entityName/:id', authenticateToken, async (req, res) => {
  const { entityName, id } = req.params;
  const actualCollection = entityName === 'User' ? 'users' : entityName;

  try {
    const collection = db.collection(actualCollection);
    const updateData = { ...req.body };

    delete updateData._id;
    delete updateData.id;

    let query = {};
    if (ObjectId.isValid(id)) {
      query = { $or: [{ _id: new ObjectId(id) }, { id: id }] };
    } else {
      query = { id: id };
    }

    const result = await collection.findOneAndUpdate(
      query,
      { $set: updateData },
      { returnDocument: 'after' }
    );

    const updatedDoc = result || await collection.findOne(query);
    if (!updatedDoc) {
      return res.status(404).json({ message: `${entityName} not found` });
    }

    // Sync Profile display_name to User full_name
    if (entityName === 'Profile' && updateData.display_name && req.user) {
      await db.collection('users').updateOne(
        { id: req.user.id },
        { $set: { full_name: updateData.display_name } }
      );
    }

    const { password, otp, ...safeDoc } = updatedDoc;
    safeDoc.id = updatedDoc._id.toString();
    broadcast(entityName, safeDoc);
    res.json(safeDoc);
  } catch (error) {
    console.error(`Update failed for entity ${entityName}`, error);
    res.status(500).json({ message: 'Update failed' });
  }
});

// Delete Entity
app.delete('/api/entities/:entityName/:id', authenticateToken, async (req, res) => {
  const { entityName, id } = req.params;
  const actualCollection = entityName === 'User' ? 'users' : entityName;

  try {
    const collection = db.collection(actualCollection);
    let query = {};
    if (ObjectId.isValid(id)) {
      query = { $or: [{ _id: new ObjectId(id) }, { id: id }] };
    } else {
      query = { id: id };
    }

    const docToDelete = await collection.findOne(query);
    if (!docToDelete) {
      return res.status(404).json({ message: `${entityName} not found` });
    }

    await collection.deleteOne(query);

    if (entityName === 'User') {
      const userStringId = docToDelete.id || docToDelete._id.toString();
      await db.collection('Profile').deleteMany({ created_by_id: userStringId });
      await db.collection('PlayerCareerStats').deleteMany({ user_id: userStringId });
      await db.collection('TeamMember').deleteMany({ user_id: userStringId });
      await db.collection('TeamJoinRequest').deleteMany({ user_id: userStringId });
    }

    broadcast(entityName, { id: docToDelete._id.toString(), deleted: true });
    res.json({ message: 'Deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Deletion failed' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Local MongoDB Express Server running on port ${PORT}`);
});
