// Every module lists its pages here. The key is the permission page key in the database.
import type { ComponentType } from 'react';
import admin from './admin';
import documentation from './documentation';
import farm from './farm';
import imports from './imports';
import invoices from './invoices';
import personal from './personal';
import rent from './rent';
import reports from './reports';

const PAGES: Record<string, ComponentType> = { ...personal, ...farm, ...rent, ...invoices, ...reports, ...imports, ...documentation, ...admin };
export default PAGES;
