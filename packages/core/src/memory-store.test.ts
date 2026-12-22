import { createMemoryStore, describeStoreContract } from './testing/index.js';

describeStoreContract('memory store', createMemoryStore);
