# CD.1: Client details and Background

Agreed with Ben, 2 Jan 2027. Rules: PG-14, PG-13, IV-10, FM-12. Step 1 of "From client story to treatment plan".

- **Client details** is the front page: Summary, Contact and admin, Treatment, Background. Every line says what is there without being opened. Contact and admin folds open in place; the rest open their page.
- **Background** is one page in three parts, the same in the side panel over a session note. A relative's history is under that person. "None" and "Still to ask" are two separate lines.
- **Forms:** Contact details and Ethnicity and religion are now two forms, used everywhere, the interview included. Edit on a client's Communications page opens the same Contact details form, at the preferences.
- **Feedback over time** is linked from the client's Assessments page, since its line left Client details.

## Removed, all approved by Ben

- The Edit client page. Old links open Client details. Deleting a client is at the bottom of Client details.
- From Client details: feedback, stressors, SMART goal count, notes, and the "coming soon" lines. The results are in Assessments. Notes are in the Contact details form for now.
- From Background: contact details, funding, emergency contacts, treating professionals and stressors.
- The prescribing doctor's card on Client details. It said whether the client takes medication, and a receptionist will see that card. It is in Background, under Medication.

## Privacy

- No new field, column or log entry. No migration. Nothing is deleted from the database.
- Background no longer sends contact details, funding or emergency contacts to the browser.
- The client panel over other pages no longer loads Background at all.
- Nothing clinical is in Contact and admin, tested in `client-details.dom.selftest.tsx`.
