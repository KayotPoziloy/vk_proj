import { RouterProvider } from 'react-router';
import { router } from './routes';
import { SessionProvider } from './hooks/useSession';

export default function App() {
  return (
    <SessionProvider>
      <RouterProvider router={router} />
    </SessionProvider>
  );
}
