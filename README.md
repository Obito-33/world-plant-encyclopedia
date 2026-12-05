# World Plant Encyclopedia

A static JavaScript plant encyclopedia backed by Supabase, with global species search powered by GBIF.

## Supabase setup

Apply the SQL files in `supabase/migrations` in filename order. The core migration creates or extends the `plants` table, enables row-level security, and defines the admin authorization function used by the other migrations.

After creating the administrator account in Supabase Authentication, grant it access by inserting its Auth user UUID:

```sql
insert into public.plant_admins (user_id)
values ('YOUR_AUTH_USER_UUID');
```

The site currently provides administrator sign-in and permission verification. It does not yet include an admin interface for editing plant records.

The anatomy migration supports either order relative to the knowledge-library migration: it adds the source foreign key after `plant_sources` exists.

## Configuration

Update the Supabase project URL and publishable key in `src/config.js` for your deployment. The browser uses the publishable key, so database access must remain protected by the row-level security policies in the migrations.

## Deployment

The site is static: serve the repository root so `index.html`, `style.css`, and `src/` remain at the same paths. GBIF and Wikimedia Commons searches require network access from visitors' browsers.
