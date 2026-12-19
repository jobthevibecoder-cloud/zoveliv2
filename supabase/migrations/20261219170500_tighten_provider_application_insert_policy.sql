alter policy "Applicants can submit their own applications"
on public.provider_applications
with check (
  (select auth.uid()) = applicant_user_id
  and status = 'pending_review'
  and terms_accepted_at is not null
  and terms_version = 'provider-terms-v1'
  and review_message is null
  and reviewed_at is null
);