BEGIN;
CREATE TABLE IF NOT EXISTS municipal_private.annual_documents (
 request_id uuid PRIMARY KEY,
 source text NOT NULL CHECK (source IN ('contracts','orders-electronic','orders-ordinary','import-contracts','import-orders')),
 year integer NOT NULL CHECK (year BETWEEN 2000 AND 2099),
 cutoff date NOT NULL CHECK (extract(year from cutoff)=year),
 payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object'),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS municipal_private.annual_document_heads (
 source text NOT NULL,
 year integer NOT NULL,
 revision bigint NOT NULL DEFAULT 1,
 request_id uuid NOT NULL,
 cutoff date NOT NULL,
 PRIMARY KEY(source,year)
);
REVOKE ALL ON municipal_private.annual_documents, municipal_private.annual_document_heads FROM PUBLIC;
COMMIT;
