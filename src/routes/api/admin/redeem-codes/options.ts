import { createFileRoute } from '@tanstack/react-router';
import { runAdminRoute } from '@/server/admin/execute';

export const Route = createFileRoute('/api/admin/redeem-codes/options')({
  server: {
    handlers: {
      GET: (context) => runAdminRoute('redeem_codes_options', context),
    },
  },
});
