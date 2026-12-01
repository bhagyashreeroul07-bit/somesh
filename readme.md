# Lost & Found - Student Community Portal (Real Firebase)
## 1. Firebase Setup - 5 Minutes
1. Go to console.firebase.google.com -> Add Project -> Name: lost-found -> Continue
2. Build > Authentication > Get Started > Sign-in method > Email/Password > Enable > Save
3. Build > Firestore Database > Create Database > Start in Production Mode > Enable
4. Build > Storage > Get Started > Start in Production Mode
5. Project Settings > Your Apps > Web App </> > Register > Copy config
6. Paste config in firebase-config.js (replace PASTE_YOUR_...)
7. Firestore > Rules > Paste firestore.rules > Publish
8. Storage > Rules > Paste storage.rules > Publish
## 2. Create Admin Account
1. Open website > Register with admin@campus.edu / your password
2. Firebase Console > Firestore > users > Find that UID > Edit role: student -> admin
3. Now login - you will see Admin Dashboard
## 3. Run Locally
VS Code > Install Live Server > Right Click index.html > Open with Live Server
OR Python: python -m http.server 8000 -> Open http://localhost:8000
IMPORTANT: Do NOT open by double-click file:// - Firebase modules need http:// (Live Server)
## 4. Deploy Online (Free)
1. Go to netlify.com/drop > Drag full folder > You get live link
2. OR Vercel: vercel.com > New Project > Upload folder
3. Add your Netlify domain in Firebase Console > Authentication > Settings > Authorized Domains
## 5. Test Checklist
- Register new student -> Login -> Logout works?
- Report Item with image -> Status Pending -> Not visible on Home?
- Login as Admin -> Approve -> Now visible on Home/Lost/Found from another phone?
- Claim item -> My Claims shows Pending -> Admin Approves -> My Claims shows Approved?
- Edit/Delete only own report -> Try to edit other's - blocked?
- Search: Type Wallet -> Filters instantly?
- Refresh page -> Data still there? (Because Firestore, not LocalStorage)
## 6. Security
- Passwords: Firebase Auth hashes them, we never store password in Firestore.
- Private data: ownerEmail is only visible to Admin, never on public cards.
- Rules: Only owner can edit/delete own, only admin can change status to Approved.
- Images: Max 2MB, only image/* type, only owner can upload to his folder.
## 7. Viva Points
- Why Firebase? Real-time onSnapshot, cross-device sync, Auth + DB + Storage in one place.
- Why Firestore Rules? To protect private info and prevent fake admin access.
- Workflow: Pending -> Approved -> Claimed -> Returned
## 8. Sample Data For Testing
- Student 1: student1@test.com / 123456 -> Report Black Wallet Lost
- Student 2: student2@test.com / 123456 -> Report HP Charger Found
- Admin: admin@campus.edu / admin123 (change role to admin in Firestore)
