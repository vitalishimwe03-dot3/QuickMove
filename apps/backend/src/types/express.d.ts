import type { Permission, UserRole } from '@qmr/shared-types';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        name: string;
        role: UserRole;
        status: string;
      };
      permissions?: Permission[];
      requestId?: string;
    }
  }
}

export {};
