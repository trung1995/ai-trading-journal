-- Custom SQL migration file, put your code below! --
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice-notes', 'voice0notes', false, 5242880, array['audio/webm', 'audio/mp4'])
on conflict (id) do nothing
--> statement-breakpoint
create policy "voice: upload own"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'voice-notes'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
--> statement-breakpoint
create policy "voice: read own"
on storage.objects for select to authenticated
using (
  bucket_id = 'voice-notes'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)