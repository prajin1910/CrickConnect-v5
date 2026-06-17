import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useVerifyEmail, useResendOtp } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const formSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6, "OTP must be 6 characters"),
});

export default function VerifyEmail() {
  const [, setLocation] = useLocation();
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      otp: "",
    },
  });

  const verifyMutation = useVerifyEmail({
    mutation: {
      onSuccess: () => {
        toast.success("Email verified! You can now login.");
        setLocation("/login");
      },
      onError: (error: any) => {
        toast.error(error.message || "Invalid OTP");
      }
    }
  });

  const resendMutation = useResendOtp({
    mutation: {
      onSuccess: () => {
        toast.success("OTP resent successfully!");
      },
      onError: (error: any) => {
        toast.error(error.message || "Failed to resend OTP");
      }
    }
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    verifyMutation.mutate({ data: values });
  }

  function handleResend() {
    const email = form.getValues("email");
    if (!email) {
      toast.error("Please enter your email first");
      return;
    }
    resendMutation.mutate({ data: { email } });
  }

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Verify Email</CardTitle>
          <CardDescription>Enter the 6-digit code sent to your email.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input placeholder="you@example.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="otp"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>OTP Code</FormLabel>
                    <FormControl>
                      <Input placeholder="123456" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full" disabled={verifyMutation.isPending}>
                {verifyMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Verify
              </Button>
              <Button 
                type="button" 
                variant="ghost" 
                className="w-full" 
                onClick={handleResend}
                disabled={resendMutation.isPending}
              >
                Resend Code
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}