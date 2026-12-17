# TrustFirst Lite — Entity Relationship Diagram

All five tables use auto-incrementing integer primary keys. `PK` means primary key, `FK` foreign key and `UK` unique key. Nullable fields are labeled optional. Foreign-key deletion actions are RESTRICT; account and history deletion never cascades automatically.

```mermaid
erDiagram
    User ||--o| Seller : "owns profile"
    User ||--o{ Transaction : "creates as buyer"
    Seller ||--o{ SocialAccount : "declares"
    Seller ||--o{ Transaction : "receives"
    Transaction ||--o| Complaint : "has"
    User o|--o{ Complaint : "reviews as admin"

    User {
        Int id PK "auto-increment"
        String name "VARCHAR(100), required"
        String email UK "VARCHAR(254), normalized"
        String password "VARCHAR(60), bcrypt hash, private"
        Role role "BUYER | SELLER | ADMIN"
        DateTime createdAt "default now"
        DateTime updatedAt "auto-updated"
    }

    Seller {
        Int id PK "auto-increment"
        Int userId FK,UK "User.id, one profile per user"
        String businessName "VARCHAR(150), required"
        String description "VARCHAR(2000), optional"
        String phone "VARCHAR(16), required"
        String location "VARCHAR(200), required"
        VerificationStatus verificationStatus "default PENDING"
        String verificationNote "VARCHAR(2000), optional, private"
        DateTime verifiedAt "optional"
        DateTime createdAt "default now"
        DateTime updatedAt "auto-updated"
    }

    SocialAccount {
        Int id PK "auto-increment"
        Int sellerId FK "Seller.id"
        SocialPlatform platform "composite unique with username"
        String username "VARCHAR(100), normalized"
        String profileUrl "VARCHAR(500), HTTP(S)"
        DateTime createdAt "default now"
        DateTime updatedAt "auto-updated"
    }

    Transaction {
        Int id PK "auto-increment"
        Int buyerId FK "User.id, BUYER"
        Int sellerId FK "Seller.id"
        String productName "VARCHAR(150), required"
        String description "VARCHAR(2000), optional"
        Decimal amount "DECIMAL(14,2), CHECK greater than 0"
        String currency "VARCHAR(3), default RWF"
        String deliveryLocation "VARCHAR(200), required"
        DateTime deliveryDate "future on creation"
        String paymentReference "VARCHAR(150), optional, user-declared"
        TransactionStatus status "default PENDING"
        DateTime createdAt "default now"
        DateTime updatedAt "auto-updated"
    }

    Complaint {
        Int id PK "auto-increment"
        Int transactionId FK,UK "Transaction.id, one complaint"
        ComplaintCategory category "required"
        String description "VARCHAR(3000), required"
        String evidenceReference "VARCHAR(500), optional, private"
        ComplaintStatus status "default PENDING"
        String adminResponse "VARCHAR(3000), optional until review"
        Int reviewedById FK "User.id, optional ADMIN"
        DateTime resolvedAt "optional until final decision"
        TransactionStatus previousTransactionStatus "saved for dispute restoration"
        DateTime createdAt "default now"
        DateTime updatedAt "auto-updated"
    }

```

## Cardinalities

| Parent               | Child         | Rule                                                                                                |
| -------------------- | ------------- | --------------------------------------------------------------------------------------------------- |
| User                 | Seller        | One user has zero or one profile; every seller has exactly one user.                                |
| User (buyer)         | Transaction   | One buyer has zero or many purchases; every purchase has one buyer.                                 |
| Seller               | SocialAccount | One seller has zero or many accounts; every account has one seller.                                 |
| Seller               | Transaction   | One seller receives zero or many purchases; every purchase has one seller.                          |
| Transaction          | Complaint     | One purchase has zero or one complaint; every complaint has one purchase.                           |
| User (administrator) | Complaint     | One admin reviews zero or many complaints; a complaint has zero or one reviewer until/after review. |

User roles on buyer/reviewer relationships are enforced by authenticated service operations. Foreign keys enforce the referenced user exists. The optional reviewer reflects a newly submitted, unreviewed complaint.

## Enum values

- **Role:** BUYER, SELLER, ADMIN.
- **VerificationStatus:** PENDING, VERIFIED, REJECTED, SUSPENDED.
- **SocialPlatform:** INSTAGRAM, FACEBOOK, TIKTOK, WHATSAPP, OTHER.
- **TransactionStatus:** PENDING, CONFIRMED, PAYMENT_RECORDED, DISPATCHED, DELIVERED, CANCELLED, REJECTED, DISPUTED.
- **ComplaintCategory:** NON_DELIVERY, WRONG_PRODUCT, DAMAGED_PRODUCT, PAYMENT_ISSUE, SUSPECTED_FRAUD, OTHER.
- **ComplaintStatus:** PENDING, UNDER_REVIEW, RESOLVED, REJECTED.

## Database constraints

Unique constraints cover normalized user email, Seller.userId, (SocialAccount.platform, SocialAccount.username), and Complaint.transactionId. The initial SQL migration includes CHECK constraints for positive money amounts, currency format and normalized emails/usernames. All relation fields are foreign keys with restrictive deletion. Required fields and enum values are enforced by PostgreSQL.

Indexes cover Seller.verificationStatus and businessName; SocialAccount.sellerId and username; Transaction.(buyerId, createdAt), (sellerId, createdAt) and status; Complaint.(status, createdAt) and reviewedById. Primary and unique keys create their own indexes. Case-insensitive substring search is intentionally simple for assessment-sized data; the businessName/username B-tree indexes do not optimize arbitrary contains searches.

`previousTransactionStatus` is a deliberate additional field on Complaint. It saves the exact eligible transaction status when a complaint changes the purchase to DISPUTED, enabling safe restoration during administrator resolution. It is not editable by clients.

## Presentation file

The standalone `docs/ERD.mmd` contains the same diagram without Markdown fences. Open it in a Mermaid-compatible viewer/editor or paste its contents into a Mermaid renderer for the presentation. This Markdown document embeds the diagram for convenient repository viewing. No credentials or real identity documents belong in the ERD.
