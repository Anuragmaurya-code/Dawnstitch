# Android release checklist

Use disposable test data. Record Android version, launcher, WebView version and the exact commit. A green automated build does not cover OEM-specific background scheduling.

## Offline and history

- Launch in airplane mode. Add a daily habit, a weekday habit, a quit habit, a 3-day weekly goal and a 15-page reading target. Restart and verify persistence.
- Log 5 pages three times. Adjust the amount to 12, then 0. Verify the chart and journal.
- Test the last day of a month, local midnight, a week with a skipped day and a timezone change. Check streaks before and after changing the first weekday.
- Add a time block and a recurring checklist. Complete the last step, reopen a step, copy a day twice and verify no duplicates. Import a calendar file containing UTC and all-day events.

## Android integration

- Add all four widgets, resize them, use Next and check off an item while the app is closed. Reopen the app. The log should agree with the widget.
- Allow and deny notifications. Test a daily reminder, an alarm channel, two coincident reminders, task lead time, reboot and a device with exact timing disabled. Test battery saver and manufacturer background restrictions.
- Enable device lock. Verify widgets hide their data, new notifications are generic, the recent-apps snapshot is hidden and cancellation does not reveal content.
- Export to a local folder, restore after clearing test data and verify history, notes, tasks, colours and custom schedules. Decline an import and try an invalid backup. Neither should modify data.
- Try 320 dp and tablet widths, font scaling and TalkBack. Check focus order, on-screen keyboard and back navigation.

## Distribution

- Use a stable, owner-controlled signing key for public updates. Keep it outside the repository and back it up separately. Verify certificate continuity before updating.
- Check the manifest, APK signature, SHA-256 and license. Test a clean installation and an update that retains existing data.
