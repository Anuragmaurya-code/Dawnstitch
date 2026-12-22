# Privacy

Dawnstitch stores the habit log, task list, notes and preferences in app-private Android storage. The app requests no Internet permission. It uses no advertising, analytics or sign-in service. Android application backup is disabled in the manifest.

Notifications and widgets may show titles and progress on the device. Enabling the app lock hides these details in widgets and replaces notification content with a generic message. The lock relies on the device credential and is a screen gate. It does not encrypt the stored journal separately.

The file picker is used for calendar imports, backups and local audio. The Android share sheet sends plan text only when you choose an app. A storage provider or recipient you select can have its own privacy practices. The project link opens an external browser.

JSON and CSV files contain readable personal information. Store them privately. To delete all app data, clear storage in Android settings and separately delete any exported files.

The optional seven-slot daily snapshots, recent reminder history, snooze state and widget preferences stay in app-private storage. History contains item titles. Restoring a database does not erase separately stored reminder history or exported files. Calendar and task imports read only the selected file. Check the preview before merging.
