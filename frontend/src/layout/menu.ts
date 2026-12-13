import { levelOf, type Me } from '../shared/app';

export const MODULES: [string, string][] = [['personal', 'Personal'], ['farm', 'Farm'], ['rent', 'Rent / Tenant'], ['shared', 'Shared'], ['admin', 'Admin']];

export const menuPages = (me: Me) => me.pages.filter((p) => levelOf(me, p.key) > 0);
