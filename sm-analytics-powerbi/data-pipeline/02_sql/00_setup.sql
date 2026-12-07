/* =============================================================================
   SM Analytics · Shopfloor Quality — data preparation pipeline
   00 · Database and layer schemas
   -----------------------------------------------------------------------------
   Layers (each one a schema):
     raw  – source extracts landed 1:1 as text (no typing, no cleaning)
     stg  – typed, cleaned, de-duplicated, codes harmonised
     dw   – star schema: conformed dimensions + facts at their natural grain
     dq   – data-quality and reconciliation results
     rpt  – semantic layer: views shaped exactly like the Power BI model tables
   Run with sqlcmd variables:  DbName
   ============================================================================= */
IF DB_ID(N'$(DbName)') IS NULL
    -- UTF-8 collation: varchar columns hold "·", "–" etc. without nvarchar overhead
    EXEC (N'CREATE DATABASE [$(DbName)] COLLATE Latin1_General_100_CI_AS_SC_UTF8');
GO
USE [$(DbName)];
GO
IF SCHEMA_ID(N'raw') IS NULL EXEC (N'CREATE SCHEMA raw');
IF SCHEMA_ID(N'stg') IS NULL EXEC (N'CREATE SCHEMA stg');
IF SCHEMA_ID(N'dw')  IS NULL EXEC (N'CREATE SCHEMA dw');
IF SCHEMA_ID(N'dq')  IS NULL EXEC (N'CREATE SCHEMA dq');
IF SCHEMA_ID(N'rpt') IS NULL EXEC (N'CREATE SCHEMA rpt');
GO
-- Pipeline run log (one row per step)
IF OBJECT_ID(N'dq.pipeline_log') IS NULL
    CREATE TABLE dq.pipeline_log (
        log_id      int IDENTITY PRIMARY KEY,
        step        varchar(60)  NOT NULL,
        object_name varchar(128) NULL,
        row_count   int          NULL,
        logged_at   datetime2(0) NOT NULL DEFAULT SYSDATETIME()
    );
GO
