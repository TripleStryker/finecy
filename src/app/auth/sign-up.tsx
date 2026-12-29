import AuthForm from '@/components/AuthForm';
import { supabase } from '@/lib/supabase';

export default function SignUpPage() {
  return (
    <AuthForm
      title="Sign up"
      loadingText="Creating account"
      isNewPassword
      onSubmit={async (email, password) => {
        const { data, error } = await supabase.auth.signUp({ email, password });

        if (!error && !data.session) {
          return 'Confirm your email before logging in';
        }

        return error?.message;
      }}
    />
  );
}
