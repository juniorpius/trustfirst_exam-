# Swagger examination testing guide

## Preparation

Start the API with `npm run start:dev`. Open **http://localhost:3000/api/docs**. Expand an endpoint, click **Try it out**, edit its request, then click **Execute**. Every route below is under `/api/v1`.

The current project's Neon database has an administrator and fictional demo accounts. Find their passwords in the private `.env` file: `ADMIN_PASSWORD`, `DEMO_SELLER_PASSWORD`, `DEMO_BUYER_PASSWORD`. Do not project that file. No real national ID, payment or external account ownership is used.

Use a unique email suffix such as `exam1` for each new run. If an email/username already exists, change the suffix. IDs in requests are examples: always replace them with IDs actually returned by this API. Save the newly created seller ID as **S**, transaction ID as **T**, social account ID as **A**, and complaint ID as **C**.

**Changing users:** call `POST /auth/login` using that user's email/password, copy `accessToken`, click **Authorize**, click **Logout** for the previous authorization if shown, paste the new token alone, click **Authorize**, then **Close**. Swagger supplies `Bearer` automatically. Logging in does not replace Swagger's saved token by itself. Public endpoints work with no token. A 401 usually means the token is missing or expired; a 403 usually means the wrong role is selected. Auth routes allow 10 requests per IP per route per minute by default; wait for the window to expire after a 429.

Generate a delivery date at demonstration time. In PowerShell:

```powershell
(Get-Date).ToUniversalTime().AddDays(7).ToString('o')
```

Copy the resulting timestamp into `deliveryDate`. The examples below use `FUTURE_ISO_TIMESTAMP` as a placeholder that **must** be replaced. Swagger's generated default already supplies a future example relative to application startup; refresh it if necessary.

## Scenario A — a successful purchase

### 1. Check deployment

Open **Health → GET /health** and Execute. Expected **200**:

```json
{ "status": "ok", "application": "up", "database": "up" }
```

### 2. Register a seller (public)

Open **Authentication → POST /auth/register**:

```json
{
  "name": "Pius Exam",
  "email": "pius.exam1@example.com",
  "password": "ExamSeller123!",
  "role": "SELLER"
}
```

Expected **201**, role SELLER, an integer ID and no password field. Registration does not log you in.

### 3. Log in as this seller and authorize

Open **POST /auth/login**:

```json
{ "email": "pius.exam1@example.com", "password": "ExamSeller123!" }
```

Expected **200**, `accessToken` and safe `user`. Authorize with this seller token. **GET /auth/me** should return the seller account with no hash.

### 4. Create the seller business (SELLER)

Open **Sellers → POST /sellers**:

```json
{
  "businessName": "Pius Exam Phones",
  "description": "Fictional smartphones and accessories for the assessment.",
  "phone": "0780000000",
  "location": "Kigali"
}
```

Expected **201**, `verificationStatus: "PENDING"`. Record its `id` as **S**. Do not supply `userId` or any verification fields. **GET /sellers/me** now returns this private profile.

### 5. Add a social account (same SELLER)

Open **Social Accounts → POST /social-accounts**:

```json
{
  "platform": "INSTAGRAM",
  "username": "@Pius_Exam1_RW",
  "profileUrl": "https://www.instagram.com/pius_exam1_rw/"
}
```

Expected **201**, normalized `username: "pius_exam1_rw"`, sellerId **S**. Save account ID **A**. This is a seller declaration, not proof of external ownership.

### 6. Log in as administrator and replace authorization

Use **POST /auth/login** with:

```json
{
  "email": "COPY_ADMIN_EMAIL_FROM_PRIVATE_ENV",
  "password": "COPY_ADMIN_PASSWORD_FROM_PRIVATE_ENV"
}
```

Replace the email and password placeholders with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from your private `.env` file. Expected **200** and role ADMIN. Replace Swagger's saved token with this administrator token.

### 7. Review the pending seller (ADMIN)

Open **GET /sellers/admin/all**. Set `verificationStatus` to **PENDING**, page **1**, limit **10**. Leave other optional query fields unchecked/empty. Execute: expected **200** with **S** in `data` (use search `Pius Exam` if needed).

Open **PATCH /sellers/{id}/verify**, set `id` to **S**:

```json
{
  "status": "VERIFIED",
  "note": "Fictional demonstration business information reviewed manually."
}
```

Expected **200**, VERIFIED and a non-null verifiedAt. The note is private. Verification means the defined manual review was completed, not a guarantee that the seller is honest.

### 8. Register and log in as a buyer (public)

**POST /auth/register**:

```json
{
  "name": "Kevine Exam",
  "email": "kevine.exam1@example.com",
  "password": "ExamBuyer123!",
  "role": "BUYER"
}
```

Expected **201**. **POST /auth/login**:

```json
{ "email": "kevine.exam1@example.com", "password": "ExamBuyer123!" }
```

Expected **200**. Replace authorization with this buyer token. Save both seller and buyer login details privately for later steps.

### 9. Search before paying (public)

Open **GET /sellers**. Set `search=Pius Exam`, `platform=INSTAGRAM`, `verificationStatus=VERIFIED`, `page=1`, `limit=10`. Expected **200**, business **S**, status VERIFIED and pagination metadata. Public results must not contain user email/password or verificationNote.

Open **GET /sellers/{id}** using **S**, and **GET /social-accounts/seller/{sellerId}** using **S**. Expected **200**, public business information and normalized account **A**.

### 10. Create the purchase (BUYER)

Open **Transactions → POST /transactions**. Replace `sellerId` with **S** and the delivery timestamp with a future value:

```json
{
  "sellerId": 1,
  "productName": "Samsung Galaxy A54",
  "description": "Fictional 128GB smartphone in good condition",
  "amount": "180000.00",
  "currency": "RWF",
  "deliveryLocation": "Kigali",
  "deliveryDate": "FUTURE_ISO_TIMESTAMP"
}
```

Expected **201**, PENDING, the authenticated buyer's ID, and amount as a decimal string (trailing zeros may be omitted). Save its `id` as **T**. Do not send buyerId or status.

### 11. Confirm the agreement (SELLER)

Log in as `pius.exam1@example.com` with `ExamSeller123!` and replace authorization. Open **GET /transactions**: expected **200**, including **T**.

Open **PATCH /transactions/{id}/status**, set `id` to **T**:

```json
{ "status": "CONFIRMED" }
```

Expected **200**, CONFIRMED. The seller agrees to the recorded purchase terms.

### 12. Record the payment reference (BUYER)

Log in as `kevine.exam1@example.com` with `ExamBuyer123!` and replace authorization. Open **PATCH /transactions/{id}/payment**, ID **T**:

```json
{ "paymentReference": "DEMO-MOMO-123456" }
```

Expected **200**, PAYMENT_RECORDED and the reference. This is declared evidence, not independent confirmation or processing of Mobile Money.

### 13. Dispatch (SELLER)

Log in as the seller and replace authorization. **PATCH /transactions/{id}/status**, ID **T**:

```json
{ "status": "DISPATCHED" }
```

Expected **200**, DISPATCHED.

### 14. Confirm receipt (BUYER)

Log in as the buyer and replace authorization. **PATCH /transactions/{id}/status**, ID **T**:

```json
{ "status": "DELIVERED" }
```

Expected **200**, DELIVERED. **GET /transactions/{id}** with **T** should show the complete purchase, payment reference and participant details without any password hashes.

## Scenario B — a private complaint and administrator outcome

This continues from delivered transaction **T** in Scenario A. It can be demonstrated immediately without waiting for a delivery deadline.

### 1. Submit a product complaint (owning BUYER)

Select the buyer token. Open **Complaints → POST /complaints**. Replace transactionId with **T**:

```json
{
  "transactionId": 1,
  "category": "DAMAGED_PRODUCT",
  "description": "Fictional examination case: the delivered phone screen was damaged.",
  "evidenceReference": "DEMO-PHOTO-REFERENCE-001"
}
```

Expected **201**, PENDING, previousTransactionStatus DELIVERED. Save complaint `id` as **C**. **GET /transactions/{id}**, **T**, now shows DISPUTED. Public **GET /sellers/{id}**, **S**, still shows VERIFIED. The complaint does not automatically establish fraud or suspend the seller.

Submit the same complaint again: expected **409** because one transaction can have only one complaint.

### 2. View the complaint as the seller

Log in as the seller and replace authorization. **GET /complaints** includes **C**. **GET /complaints/{id}**, **C**, returns **200**. The seller can view the case but cannot resolve it.

### 3. Start review (ADMIN)

Log in as the administrator and replace authorization. **GET /complaints** returns all complaints. **PATCH /complaints/{id}/resolve**, ID **C**:

```json
{
  "status": "UNDER_REVIEW",
  "adminResponse": "The fictional damage complaint is being investigated."
}
```

Omit `transactionStatus` for UNDER_REVIEW; if Swagger includes this optional example property, delete it from the request. Expected **200**, UNDER_REVIEW, the administrator's reviewedById, resolvedAt null and the transaction still DISPUTED.

### 4. Record the final outcome (ADMIN)

Use the same endpoint and complaint **C**:

```json
{
  "status": "RESOLVED",
  "adminResponse": "Both fictional parties confirmed that a replacement product was delivered.",
  "transactionStatus": "DELIVERED"
}
```

Expected **200**, RESOLVED, non-null resolvedAt, administrator reviewer and transaction DELIVERED. Omitting transactionStatus restores the saved pre-dispute status; DELIVERED is permitted for a justified RESOLVED decision. REJECTED decisions restore the saved status only.

Attempt to change the finalized complaint to REJECTED: expected **409**. Final decisions cannot be silently overwritten.

### 5. Read the outcome (BUYER)

Replace authorization with the buyer's token. **GET /complaints/{id}**, **C**, returns the response, final status and resolution time. Password hashes must be absent.

## Scenario C — non-delivery deadline rule

1. As the buyer, create **another** transaction with seller **S**. Choose a deliveryDate approximately two minutes in the future. PowerShell: `(Get-Date).ToUniversalTime().AddMinutes(2).ToString('o')`. Save its ID as **T2**.
2. As the seller, confirm **T2** with `{"status":"CONFIRMED"}`.
3. As the buyer, record `{"paymentReference":"DEMO-OVERDUE-001"}`.
4. Before the deadline, POST the complaint below with transactionId **T2**: expected **400**, explaining the agreed deadline has not passed.
5. Once the real deadline passes, submit exactly the same complaint: expected **201**, and **T2** becomes DISPUTED.

```json
{
  "transactionId": 2,
  "category": "NON_DELIVERY",
  "description": "Fictional purchase: the agreed delivery deadline passed without delivery.",
  "evidenceReference": "DEMO-OVERDUE-001"
}
```

As ADMIN, reject it with a reason if the fictional evidence is unsupported:

```json
{
  "status": "REJECTED",
  "adminResponse": "The fictional case was reviewed and the supplied evidence did not support the allegation."
}
```

Expected **200**, complaint REJECTED, resolvedAt set and transaction restored to PAYMENT_RECORDED. The API does not offer a backdating endpoint or editable purchase terms to bypass the deadline rule. The automated local integration tests use controlled database fixtures to test elapsed deadlines quickly.

## Scenario D — validation and authorization checks

Use fresh transaction IDs where the listed starting state is required. Each attempt should fail without altering protected data.

| Token/state             | Endpoint and test                                                               | Expected                         |
| ----------------------- | ------------------------------------------------------------------------------- | -------------------------------- |
| Public                  | Register with `role: "ADMIN"`                                                   | 400                              |
| Public                  | Register duplicate email using different capitalization                         | 409                              |
| Public                  | Register password `short`                                                       | 400                              |
| Public                  | Login wrong password                                                            | 401, generic invalid credentials |
| No token                | GET `/auth/me` or `/transactions`                                               | 401                              |
| BUYER                   | POST `/sellers` with a valid profile body                                       | 403                              |
| SELLER                  | PATCH `/sellers/S/verify` with VERIFIED and note                                | 403                              |
| Owning SELLER           | PATCH `/sellers/S` with `{"verificationStatus":"VERIFIED"}`                     | 400                              |
| Other SELLER            | PATCH `/sellers/S` with `{"location":"Elsewhere"}`                              | 404                              |
| Public                  | GET `/sellers?page=0&limit=101`                                                 | 400                              |
| Public                  | GET `/sellers/not-an-integer`                                                   | 400                              |
| SELLER                  | POST social account with `profileUrl: "ftp://example.com"`                      | 400                              |
| SELLER                  | Duplicate platform/username with leading @ and different case                   | 409                              |
| SELLER                  | Include another sellerId in a social account request                            | 400                              |
| BUYER                   | Create a transaction with `amount: 0`, negative or more than two decimal places | 400                              |
| BUYER                   | Create with past deliveryDate or a PENDING/SUSPENDED seller                     | 400                              |
| BUYER                   | Supply buyerId or status in create transaction                                  | 400                              |
| Other BUYER             | GET another buyer's `/transactions/T`                                           | 404                              |
| BUYER, PENDING          | Record payment before seller confirmation                                       | 400                              |
| BUYER, PENDING          | Change status to CONFIRMED                                                      | 403                              |
| SELLER, CONFIRMED       | Change status directly to DISPATCHED                                            | 400                              |
| BUYER, PAYMENT_RECORDED | Change status to CANCELLED                                                      | 400                              |
| BUYER, PENDING          | Create complaint                                                                | 400                              |
| Other BUYER             | Submit complaint for someone else's transaction                                 | 404                              |
| SELLER                  | Resolve a complaint with a valid resolution body                                | 403                              |
| ADMIN                   | Resolve without adminResponse or with empty/whitespace response                 | 400                              |
| ADMIN                   | Overwrite a RESOLVED/REJECTED complaint                                         | 409                              |
| Owning SELLER           | DELETE `/sellers/S` after transactions exist                                    | 409                              |
| Owning BUYER            | DELETE a confirmed/paid/delivered/disputed transaction                          | 400                              |

To test another buyer's isolation, register `other.exam1@example.com` with role BUYER, log in, replace authorization and try **T** and **C**. Both private detail endpoints return 404, and their paginated lists do not include these records. Logging in as ADMIN then listing transactions/complaints should show the records.

## Scenario E — editable records, cancellation and safe deletion

1. As the owning SELLER, PATCH `/sellers/S` with `{"description":"Updated fictional business description."}`. Expected 200 and PENDING. Confirm public status changed; new purchases must fail until an ADMIN verifies it again. Existing transactions and complaints remain accessible.
2. As ADMIN, reverify **S**. As the SELLER, PATCH `/social-accounts/A` with a different HTTP(S) profileUrl. Expected 200; `/sellers/me` now shows PENDING again. Reverify after making all account changes.
3. As BUYER create a fresh PENDING transaction. DELETE `/transactions/{id}` as its buyer: expected 204 with no body. GET it afterwards returns 404.
4. Create another PENDING purchase and PATCH its status as the buyer with `{"status":"CANCELLED"}`: expected 200. A seller's later confirmation attempt returns 400; the cancelled history cannot be deleted.
5. Create another PENDING purchase, confirm as SELLER, then cancel as BUYER before recording payment: expected 200. After PAYMENT_RECORDED, cancellation is forbidden.
6. Create another PENDING purchase and PATCH status as SELLER with `{"status":"REJECTED"}`: expected 200.
7. For seller/social deletion, register a separate SELLER with a new email, create an unused business profile and add an OTHER account with a unique username and `https://example.com/fictional`. DELETE its own social account: expected 204. DELETE its own unused seller profile: expected 204. A seller involved in any transaction cannot be deleted.
8. As ADMIN suspend **S** with `{"status":"SUSPENDED","note":"Fictional administrative review pending."}`. Public status becomes SUSPENDED. A seller edit must leave SUSPENDED intact, new purchases fail, and transaction/complaint history remains readable. Only ADMIN can reverify.

## Finish

Show the ERD, SQL migration and automated test results. Check `/health` once more. Remove saved Swagger authorization on a shared demonstration computer. Keep all demonstration evidence fictional and never treat a verification label or complaint as proof of honesty or fraud.
