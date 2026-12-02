import { createFileRoute } from '@tanstack/react-router';
import { runAdminRoute } from '@/server/admin/execute';

export const Route = createFileRoute('/api/admin/redeem-codes/batches')({
  server: {
    handlers: {
      GET: (context) => runAdminRoute('redeem_batches_list', context),
    },
  },
});
