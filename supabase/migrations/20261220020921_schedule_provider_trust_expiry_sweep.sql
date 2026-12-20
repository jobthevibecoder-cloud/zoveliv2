create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('zoveli-provider-trust-expiry-sweep','0 3 * * *',$$select private.expire_provider_documents();$$);
