# Couple Diary Cloud Setup

## 1. Enable Cloud Development

Open this project in WeChat DevTools, then enable Cloud Development for the current mini program.

The project already declares:

```json
"cloudfunctionRoot": "cloudfunctions/"
```

If you want to pin a specific cloud environment, edit `utils/cloud.js`:

```js
const CLOUD_ENV = 'your-env-id'
```

If `CLOUD_ENV` is empty, the mini program uses the default cloud environment selected in DevTools.

## 2. Create Database Collections

Create these collections in Cloud Development Database:

- `couple_diaries`
- `couple_diary_entries`
- `couple_diary_sessions`
- `couple_album_photos`
- `portfolio_photos`

Recommended permissions:

- All three collections: only cloud functions can read/write.
- Do not allow direct client reads or writes.

The mini program calls the `coupleDiary` cloud function for every action, so direct database permissions are not needed.

## 3. Upload Cloud Function

In WeChat DevTools:

1. Right-click `cloudfunctions/coupleDiary`.
2. Choose install dependencies if prompted.
3. Choose upload and deploy cloud function.

The function handles:

- `create`: create a couple diary space and return a diary code.
- `unlock`: join/unlock with diary code and password.
- `list`: list diary entries after session verification.
- `add`: add a diary entry after session verification.
- `delete`: soft-delete a diary entry after session verification.
- `albumPrepareUpload`: create a verified cloud storage path for album upload.
- `albumAdd`: register an uploaded album photo with visibility.
- `albumList`: list couple-visible photos plus the user's private photos.
- `albumDelete`: delete only photos uploaded by the current user.
- `portfolioPrepareUpload`: create a verified cloud storage path for public portfolio submission.
- `portfolioSubmit`: submit a mobile-uploaded portfolio photo for review.
- `portfolioListApproved`: list approved portfolio photos for the home page.
- `portfolioListMine`: list the current user's submissions.
- `portfolioListPending`: list pending submissions for admins.
- `portfolioApprove` / `portfolioReject` / `portfolioDelete`: review actions for admins.

## 6. Portfolio Admin

The home page now reads portfolio works from the cloud database only. Legacy COS works must be imported once into `portfolio_photos`.

Mobile uploads to the public portfolio are saved as `pending` by default. They do not appear on the home page until approved.

To enable the review page:

1. Open `REVIEW` in the mini program.
2. Copy the OpenID shown on the no-permission screen.
3. Add it to `ADMIN_OPENIDS` in `cloudfunctions/coupleDiary/index.js`.

Example:

```js
const ADMIN_OPENIDS = ['your-openid-here']
```

Then redeploy `coupleDiary`.

To migrate old hard-coded COS photos:

1. Open `REVIEW`.
2. Tap `IMPORT LEGACY WORKS`.
3. The cloud function creates approved `legacy_cos` records in `portfolio_photos`.
4. Recompile or pull down refresh the home page.

After migration, home page visibility is controlled by:

- `status: approved`
- `showOnHome: true`
- `hidden != true`
- `deleted != true`

## 4. User Flow

Creator:

1. Open `COUPLE DIARY`.
2. Choose `CREATE`.
3. Set a password.
4. Copy the generated diary code.
5. Send the diary code and password to the partner.

Partner:

1. Open `COUPLE DIARY`.
2. Choose `JOIN`.
3. Enter diary code and password.
4. Both users now read and write the same cloud diary.

## 5. Security Notes

Passwords are sent only to the cloud function and stored as salted SHA-256 hashes.

The client stores:

- diary code
- temporary session token

The session token expires after 7 days. After expiry, the user must enter the password again.

Entries are soft-deleted with `deleted: true`, so accidental delete recovery is possible from the cloud database.
