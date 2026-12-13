import AuditLog from './AuditLog';
import Backups from './Backups';
import Permissions from './Permissions';
import Sharing from './Sharing';
import Users from './Users';

export default {
  'admin.users': Users, 'admin.permissions': Permissions, 'admin.sharing': Sharing, 'admin.audit': AuditLog, 'admin.backups': Backups,
};
