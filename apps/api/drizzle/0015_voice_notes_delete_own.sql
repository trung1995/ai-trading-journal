-- Custom SQL migration file, put your code below! --
-- The API deletes a recording right after it downloads it, with the owner's own token.
create policy "voice: delete own"
on storage.objects for delete to authenticated
using (
  bucket_id = 'voice-notes'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);