// Notification email for a contact form submission
// (reference/spec/03-backend.md §7 step 5). Rendered server-side by
// `@apostrophecms/email`; `@apostrophecms/email` also derives the plain-text
// alternative from this markup.
export default function ({
  fullName, email, areaOfInterest, submittedAt
}) {
  return (
    <html>
      <body>
        <h1>New contact form submission</h1>
        <p><strong>Name:</strong> {fullName}</p>
        <p><strong>Email:</strong> {email}</p>
        <p><strong>Area of interest:</strong> {areaOfInterest}</p>
        <p><strong>Time:</strong> {submittedAt}</p>
      </body>
    </html>
  );
}
