import { createFileRoute } from '@tanstack/react-router';
import { runAdminRoute } from '@/server/admin/execute';

export const Route = createFileRoute('/api/admin/redeem-codes')({
  server: {
    handlers: {
      GET: (context) => runAdminRoute('redeem_codes_list', context),
      POST: (context) => runAdminRoute('redeem_codes_create', context),
      PATCH: (context) => runAdminRoute('redeem_codes_update', context),
    },
  },
});
