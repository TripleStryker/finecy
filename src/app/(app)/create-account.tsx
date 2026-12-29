import AuthForm from '@/components/AuthForm';
import { supabase } from '@/lib/supabase';
import { router } from 'expo-router';
import { Toast } from 'toastify-react-native';

// Turns the guest into a user with an account, the receipts stay the same
export default function CreateAccountPage() {
  return (
    <AuthForm
      title="Create account"
      hint="Your saved receipts will stay in your account."
      loadingText="Creating account"
      isNewPassword
      onSubmit={async (email, password) => {
        const { data, error } = await supabase.auth.updateUser({
          email,
          password,
        });

        if (error) {
          return error.message;
        }

        if (data.user.is_anonymous) {
          return 'Confirm your email first';
        }

        Toast.show({
          type: 'success',
          text1: 'Account created',
        });

        router.back();
      }}
    />
  );
}
