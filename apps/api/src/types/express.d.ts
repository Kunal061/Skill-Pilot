import { AuthenticatedUser } from '@/common/current-user.decorator';

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
    rawBody?: Buffer;
  }
}
