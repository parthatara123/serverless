import serverlessExpress from 'serverless-http';
import { createApp } from './app';

export const handler = serverlessExpress(createApp());
