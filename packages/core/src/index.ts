export { defineCollection } from './collection.js';
export type { Collection, CollectionDefinition, Migrate } from './collection.js';
export { createDocumentRepository } from './document-repository.js';
export type {
  Document,
  DocumentPage,
  DocumentRepository,
  DocumentRepositoryOptions,
} from './document-repository.js';
export {
  DocumentKeyConflictError,
  DocumentMigrationError,
  DocumentNotFoundError,
  DocumentSchemaVersionError,
  DocumentValidationError,
  InvalidCursorError,
} from './errors.js';
export { createNick } from './nick.js';
export type { Nick, NickOptions, StoreSource } from './nick.js';
export { isRole, roles } from './role.js';
export type { Role } from './role.js';
export type {
  DocumentPosition,
  DocumentRecords,
  ReplaceResult,
  Store,
  StoredDocument,
} from './store.js';
