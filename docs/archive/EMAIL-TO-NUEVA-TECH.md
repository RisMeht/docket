Subject: Making Docket easier to connect to Canvas — request for an OAuth pilot

Hi Nueva Technology Team,

I'm building Docket, a student planner that brings Canvas classes, assignments, and deadlines into a simpler interface. My goal is to make it easier for students to see what they need to do and stay organized.

I'd love your help making the initial connection much easier. Instead of asking students to create and copy an access token, I want them to choose Nueva, sign in through our normal Canvas login, and approve Docket. Canvas supports this through OAuth, and I've implemented the connection flow in Docket. The remaining step is school approval and an administrator-created API Developer Key.

Would you be open to reviewing Docket and starting with a small, school-approved pilot? I'm happy to walk you through a demo, share the code and API endpoints, and work through any privacy, security, or student-data requirements before enabling the new connection.

For whoever manages Canvas integrations, the request is for an **API Developer Key for OAuth 2.0**, with these redirect URLs:

- Test: https://test.docketplanner.me/api/auth/canvas/oauth/callback
- Live, when approved: https://docketplanner.me/api/auth/canvas/oauth/callback

I'd like to agree on the minimum permissions needed for the features you approve. Docket reads course and assignment information, grades, and course content. It also has student-initiated submission, discussion, and messaging features, so those permissions should be reviewed explicitly rather than treated as read-only access. Students would sign in on Canvas; Docket would not receive their Canvas passwords. Access credentials are encrypted on the server.

Could you let me know the right person to speak with and the review process you'd like me to follow? If a key is approved, we can use your preferred secure method to provision its credentials.

Thank you for taking a look and helping me make this easier for students!

Rishaan Mehta
Docket: https://docketplanner.me
Privacy: https://docketplanner.me/privacy

---

Reference for the technical review: [Canvas developer keys](https://developerdocs.instructure.com/services/canvas/oauth2/file.developer_keys).

This is a draft for Rishaan to send. No email has been sent.
