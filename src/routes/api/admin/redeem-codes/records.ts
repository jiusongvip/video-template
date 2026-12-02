import { createFileRoute } from '@tanstack/react-router';
import { runAdminRoute } from '@/server/admin/execute';

export const Route = createFileRoute('/api/admin/redeem-codes/records')({
  server: {
    handlers: {
      GET: (context) => runAdminRoute('redeem_records_list', context),
      POST: (context) => runAdminRoute('redeem_records_revoke', context),
    },
  },
});
