import SignupForm from './SignupForm'

export default function SignupPage({
  searchParams,
}: {
  searchParams: { invite?: string }
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-sm">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">Create account</h1>
          <p className="text-sm text-gray-500 mb-6">
            {searchParams.invite ? 'Sign up to join your team.' : 'Get started for free.'}
          </p>

          <SignupForm inviteToken={searchParams.invite} />

          <p className="mt-6 text-center text-sm text-gray-500">
            Already have an account?{' '}
            <a href="/auth/login" className="text-blue-600 hover:underline font-medium">
              Sign in
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}
