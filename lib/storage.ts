import { S3Client } from "@aws-sdk/client-s3";

// Neon Object Storage, S3-compatible. Credentials, endpoint and region come from the AWS_*
// variables that `neon link` / `neon env pull` write for the checked-out branch, so `dev` and
// `main` each use their own copy of the bucket.
export const storage = new S3Client({ forcePathStyle: true }); // Neon requires path-style addressing

// Private bucket declared in neon.ts: every read needs a credential or a signed link.
export const BUCKET = "citizen-vault";
