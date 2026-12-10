import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import { globalIgnores } from 'eslint/config';

const config = [globalIgnores(['apps/mobile/**', '.superpowers/**', '.agents/**']), ...nextVitals, ...nextTs];
export default config;
