import AuthForm from '@/components/AuthForm';
import { supabase } from '@/lib/supabase';

export default function LogInPage() {
  return (
    <AuthForm
      title="Log in"
      loadingText="Logging in"
      onSubmit={async (email, password) => {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        return error?.message;
      }}
    />
  );
}
