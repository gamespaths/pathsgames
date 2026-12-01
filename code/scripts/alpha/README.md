# Alpha stage — scripts, workflows and runbooks

Everything needed to deploy, open, watch and recover the **alpha** release of Paths Games (V0,
step 42). Design and decisions: [Step 42](../../../wiki/documentation_v0/Step42_AlphaLaunch.md).

## 1. Purpose: two sites, one alpha

| Piece | Where | Name |
|-------|-------|------|
| Backend | SAM stage `alpha`, region `us-east-1` | stack `pathsgames-alpha`, table `PathsGamesBackend-alpha`, public API `https://api-alpha.paths.games`, admin API on its raw `execute-api` URL (IP allow-list) |
| Website | the **production** site, CloudFront + S3 in `us-east-1` | bucket `pathsgames-com`, domain `https://paths.games` (also `www.paths.games`); `pathsgames.com` and `www.pathsgames.com` answer 301 to `https://paths.games` |

There is no `alpha.paths.games` site. The old landing (`code/website/html`) is retired in 0.42:
react-game sits at the bucket root. The bucket prefix `data/*` holds the story catalog written by the
Story Lambda (`POST /api/admin/stories/catalog`): no deploy ever touches it.

## 2. Prerequisites

- AWS CLI v2 and AWS SAM CLI; Node.js 20+ and npm; Python 3.13 (3.11+ for the deploy script).
- The existing dedicated IAM deploy user (access keys) with the policies of §4.
- The Route 53 hosted zone of `paths.games` and an **issued ACM certificate in `us-east-1`**
  covering `api-alpha.paths.games` (the production certificate covers `*.paths.games`).
- The website infrastructure applied with Terraform (`code/website/terraform-aws`, §7).

## 3. Local configuration (not versioned)

**Root `.env`** — the stage keys read by `code/scripts/prod/aws_backend_deploy_stage.sh`
(empty = keep the samconfig / template / previous stack value):

| Key | Purpose |
|-----|---------|
| `AWS_ALPHA_LAMBDA_JWT_SECRET` | Required, own value (`openssl rand -base64 48`), never a committed default |
| `AWS_ALPHA_LAMBDA_TURNSTILE_SECRET_KEY` | Cloudflare Turnstile secret of `paths.games` |
| `AWS_ALPHA_APIGW_CUSTOM_DOMAIN` | `api-alpha.paths.games` |
| `AWS_ALPHA_ACM_DOMAIN_CERTIFICATE_ARN`, `AWS_ALPHA_ROUTE53_DOMAIN_HOSTED_ZONE` | ACM certificate (us-east-1) and hosted zone id |
| `AWS_ALPHA_APIGW_CORS_ORIGINS` | `https://paths.games,https://www.paths.games` |
| `AWS_ALPHA_S3_BUCKET_WEBSITE`, `AWS_ALPHA_CLOUDFRONT_DISTRIBUTION_ID` | `pathsgames-com` and its distribution id (catalog export + website deploy) |
| `AWS_ALPHA_SNS_ALARM_EMAIL` | Email of the alarm topic **and** of the budget warnings; empty = no alarms |
| `AWS_ALPHA_BUDGETS_LIMIT` | Monthly budget in USD (template default 10) |
| `AWS_ALPHA_APIGW_THROTTLE_RATE`, `AWS_ALPHA_APIGW_THROTTLE_BURST` | Public API throttling (50 / 100) |
| `AWS_ALPHA_APIGW_ADMIN_THROTTLE_RATE`, `AWS_ALPHA_APIGW_ADMIN_THROTTLE_BURST` | Admin API throttling (5 / 10) |
| `AWS_ALPHA_LAMBDA_SMOKE_TEST_ENABLED`, `AWS_ALPHA_LAMBDA_SMOKE_WEBSITE_URL` | v1.1.0, optional: `false` disables the smoke schedule and the post-deploy run; website checked by the smoke test (empty = samconfig value `https://paths.games`). Add by hand to `.env` (copy from `.env.example`) |
| `AWS_ALPHA_APIGW_ADMIN_IP_WHITELIST` | Optional, manual deploys only: extra IPs merged with the caller IP |

**`code/frontend/react-game/.env.alpha`** — git-ignored; it must set **every** `VITE_*` key of
`code/frontend/react-game/.env.example`, because Vite loads `.env` first and any missing key would
ship its dev value. `deploy_website.sh` refuses to build when a key is missing or still `CHANGE_ME`.
Alpha values: `VITE_API_URL=https://api-alpha.paths.games`,
`VITE_DEFAULT_SERVERS='[{"label":"Alpha","url":"https://api-alpha.paths.games"}]'`,
`VITE_ENV_BADGE=alpha` (the header badge), the production `VITE_CF_TURNSTILE_KEY` and `VITE_GTM_ID`,
and the game options (`VITE_MATCH_START_DELAY`, `VITE_TURNSTILE_*`, `VITE_RESUME_WITHOUT_MODAL`,
`VITE_ADD_COMING_SOON_STORIES`, `VITE_HIDE_STORIES`, `VITE_TUTORIAL_CATEGORY`, and since v1.14.0 the animation keys `VITE_ANIM_DEAL`, `VITE_ANIM_DEAL_FACEDOWN`, `VITE_ANIM_PLAY`, `VITE_ANIM_TURN`, `VITE_ANIM_TURN_MODE`, `VITE_ANIM_SPEED`, `VITE_ANIM_DECK`, and since v1.15.0 `VITE_ANIM_COVER`, `VITE_ANIM_COVER_MAX_S`, and since v1.16.0 `VITE_PHONE_PAGE_FOCUS`).

## 4. IAM configuration

**Script (recommended):** `code/scripts/prod/aws_create_policy_github_actions.sh` creates (or updates, as a new
default version) the managed policy `paths-games-deployer`: everything below **plus** least-privilege S3
(SAM artifacts prefix, website bucket) and CloudFront (invalidation of the one distribution), so the
`AmazonS3FullAccess` / `CloudFrontFullAccess` policies can go. Values come from `samconfig.toml [alpha]` and
`.env` (`AWS_ALPHA_S3_BUCKET_WEBSITE`, `AWS_ALPHA_CLOUDFRONT_DISTRIBUTION_ID`, `AWS_ALPHA_ROUTE53_DOMAIN_HOSTED_ZONE`).
`--dry-run` prints the JSON only; `--attach-user <user>` attaches it; `--detach-full` also removes the two FullAccess policies.

Manual alternative:

The deploy user keeps `AmazonS3FullAccess` and `CloudFrontFullAccess`. **Add** the inline policy
`pathsgames-alpha-sam-deploy` (replace `ACCOUNT_ID` and `HOSTED_ZONE_ID`):

```json
{"Version":"2012-10-17","Statement":[
{"Sid":"CloudFormation","Effect":"Allow","Action":"cloudformation:*","Resource":"arn:aws:cloudformation:us-east-1:ACCOUNT_ID:stack/pathsgames-alpha*/*"},
{"Sid":"SamTransform","Effect":"Allow","Action":"cloudformation:CreateChangeSet","Resource":"arn:aws:cloudformation:us-east-1:aws:transform/Serverless-2016-10-31"},
{"Sid":"CfnRead","Effect":"Allow","Action":["cloudformation:ValidateTemplate","cloudformation:GetTemplateSummary","cloudformation:ListStacks"],"Resource":"*"},
{"Sid":"Lambda","Effect":"Allow","Action":"lambda:*","Resource":"arn:aws:lambda:us-east-1:ACCOUNT_ID:function:pathsgames-alpha-*"},
{"Sid":"ApiGateway","Effect":"Allow","Action":["apigateway:GET","apigateway:POST","apigateway:PUT","apigateway:PATCH","apigateway:DELETE","apigateway:TagResource"],"Resource":"arn:aws:apigateway:us-east-1::/*"},
{"Sid":"DynamoDB","Effect":"Allow","Action":"dynamodb:*","Resource":"arn:aws:dynamodb:us-east-1:ACCOUNT_ID:table/PathsGamesBackend-alpha*"},
{"Sid":"IamRoles","Effect":"Allow","Action":["iam:CreateRole","iam:DeleteRole","iam:GetRole","iam:UpdateRole","iam:TagRole","iam:UntagRole","iam:PutRolePolicy","iam:DeleteRolePolicy","iam:GetRolePolicy","iam:AttachRolePolicy","iam:DetachRolePolicy","iam:UpdateAssumeRolePolicy"],"Resource":"arn:aws:iam::ACCOUNT_ID:role/pathsgames-alpha-*"},
{"Sid":"PassRoleToLambda","Effect":"Allow","Action":"iam:PassRole","Resource":"arn:aws:iam::ACCOUNT_ID:role/pathsgames-alpha-*","Condition":{"StringEquals":{"iam:PassedToService":"lambda.amazonaws.com"}}},
{"Sid":"Logs","Effect":"Allow","Action":"logs:*","Resource":"arn:aws:logs:us-east-1:ACCOUNT_ID:log-group:/aws/lambda/pathsgames-alpha-*"},
{"Sid":"EventBridge","Effect":"Allow","Action":"events:*","Resource":"arn:aws:events:us-east-1:ACCOUNT_ID:rule/pathsgames-alpha-*"},
{"Sid":"CloudWatch","Effect":"Allow","Action":["cloudwatch:PutDashboard","cloudwatch:GetDashboard","cloudwatch:DeleteDashboards","cloudwatch:ListDashboards","cloudwatch:PutMetricAlarm","cloudwatch:DeleteAlarms","cloudwatch:DescribeAlarms","cloudwatch:TagResource"],"Resource":"*"},
{"Sid":"Sns","Effect":"Allow","Action":"sns:*","Resource":"arn:aws:sns:us-east-1:ACCOUNT_ID:pathsgames-alpha-*"},
{"Sid":"Budgets","Effect":"Allow","Action":["budgets:ViewBudget","budgets:ModifyBudget","budgets:TagResource","budgets:UntagResource","budgets:ListTagsForResource"],"Resource":"arn:aws:budgets::ACCOUNT_ID:budget/pathsgames-alpha*"},
{"Sid":"Route53","Effect":"Allow","Action":["route53:GetHostedZone","route53:ChangeResourceRecordSets","route53:ListResourceRecordSets"],"Resource":"arn:aws:route53:::hostedzone/HOSTED_ZONE_ID"},
{"Sid":"Route53Read","Effect":"Allow","Action":["route53:GetChange","acm:DescribeCertificate"],"Resource":"*"}]}
```

Every resource the monitoring stack (`template/monitoring.yaml`) creates on a public stage is named `pathsgames-<stage>…` (dashboard
`pathsgames-alpha`, topic `pathsgames-alpha-alarms`, alarms `pathsgames-alpha-*`, budget
`pathsgames-alpha-monthly`) so it matches this policy. If the first deploy fails on a missing
action, CloudFormation names it in the stack events: add it and redeploy.

**Recommended, optional** — the Deny policy `pathsgames-protect-data` on the same user (the Story
Lambda writes the catalog with its own role, so it is unaffected):

```json
{"Version":"2012-10-17","Statement":[
{"Sid":"ProtectCatalog","Effect":"Deny","Action":["s3:DeleteObject","s3:PutObject"],"Resource":"arn:aws:s3:::pathsgames-com/data/*"},
{"Sid":"ProtectTfState","Effect":"Deny","Action":["s3:DeleteBucket","s3:DeleteObject"],"Resource":["arn:aws:s3:::pathsgames-production-iac/production/website/*","arn:aws:s3:::pathsgames-production-iac","arn:aws:s3:::pathsgames-test-iac"]}]}
```

## 5. GitHub Environment `alpha` (created by hand: Settings → Environments)

**ADD secrets**
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (the existing IAM user)
- `AWS_ALPHA_LAMBDA_JWT_SECRET` (`openssl rand -base64 48`), `AWS_ALPHA_LAMBDA_TURNSTILE_SECRET_KEY`, `AWS_ALPHA_SNS_ALARM_EMAIL`
- `AWS_ALPHA_S3_BUCKET_WEBSITE` (`pathsgames-com`)
- `AWS_ALPHA_CLOUDFRONT_DISTRIBUTION_ID` (production distribution)
- `AWS_ALPHA_ACM_DOMAIN_CERTIFICATE_ARN`, `AWS_ALPHA_ROUTE53_DOMAIN_HOSTED_ZONE`: a secret **or** a variable with the same name (the workflow reads `vars` first, then `secrets`)
- `VITE_CF_TURNSTILE_KEY`, `VITE_GTM_ID`: a variable **or** a secret with the same name (the workflow reads `vars` first, then `secrets`)

**ADD variables**
- `AWS_ALPHA_LAMBDA_GOOGLE_CLIENT_ID` (V1.2.0, required: the deploy script refuses an empty value or the dev placeholder; client of the prod Google Cloud project, origins `paths.games` and `www.paths.games`; the workflow `alpha-deploy-backend-aws.yml` passes it to `deploy_backend.sh`; optional `AWS_ALPHA_LAMBDA_RATE_LIMIT_GOOGLE_PER_IP`)
- `AWS_REGION=us-east-1`
- `AWS_ALPHA_APIGW_CORS_ORIGINS=https://paths.games,https://www.paths.games`
- `AWS_ALPHA_APIGW_CUSTOM_DOMAIN=api-alpha.paths.games`
- `AWS_ALPHA_BUDGETS_LIMIT`
- `AWS_ALPHA_APIGW_THROTTLE_RATE=50`, `AWS_ALPHA_APIGW_THROTTLE_BURST=100`, `AWS_ALPHA_APIGW_ADMIN_THROTTLE_RATE=5`, `AWS_ALPHA_APIGW_ADMIN_THROTTLE_BURST=10`
- `VITE_API_URL=https://api-alpha.paths.games`
- `VITE_DEFAULT_SERVERS=[{"label":"Alpha","url":"https://api-alpha.paths.games"}]`
- `VITE_ENV_BADGE=alpha`
- `VITE_MATCH_START_DELAY`, `VITE_TURNSTILE_DELAY_BEFORE_START`, `VITE_TURNSTILE_PASS_TTL_MINUTES`
- `VITE_TURNSTILE_APPEARANCE_HOME`, `VITE_TURNSTILE_APPEARANCE_START`, `VITE_TURNSTILE_APPEARANCE_GUEST`
- `VITE_RESUME_WITHOUT_MODAL`, `VITE_ADD_COMING_SOON_STORIES`, `VITE_HIDE_STORIES`, `VITE_TUTORIAL_CATEGORY`
- `VITE_ANIM_DEAL`, `VITE_ANIM_DEAL_FACEDOWN`, `VITE_ANIM_PLAY`, `VITE_ANIM_TURN`, `VITE_ANIM_TURN_MODE`, `VITE_ANIM_SPEED`, `VITE_ANIM_DECK`, `VITE_ANIM_COVER`, `VITE_ANIM_COVER_MAX_S` (v1.14.0, cover keys v1.15.0; defaults `true`, `true`, `true`, `true`, `full`, `0.25`, `under`, `true`, `10`)
- `VITE_PHONE_PAGE_FOCUS` (v1.16.0, default `true`; `false` = phones always show both pages)

Every `VITE_*` variable must be **non-empty**: the website workflow writes only the non-empty ones
to `.env.alpha` and the deploy script then refuses to build if one is missing.

**REMOVE / do NOT create**
- `AWS_ALPHA_APIGW_ADMIN_IP_WHITELIST` in GitHub (only an optional local `.env` key for manual deploys);
- no `AWS_REGION_WEBSITE` / `AWS_REGION_ALPHA`;
- the old repository-level secrets `S3_BUCKET_WEBSITE` and `CLOUDFRONT_DISTRIBUTION_ID` (replaced by the `AWS_ALPHA_*` ones);
- the old repository-level `AWS_REGION` secret: remove it after the first successful run of both workflows;
- `website-deploy.yml` is deleted (replaced by the two workflows below).

## 6. Scripts and workflows

| Script | Usage | What it does |
|--------|-------|--------------|
| `deploy_backend.sh` | `deploy_backend.sh [--auto-confirm]` | Runs `code/scripts/prod/aws_backend_deploy_stage.sh alpha`: `sam build` + `sam deploy --config-env alpha` with the samconfig overrides, the `.env` stage keys, the throttles, `AlarmEmail`/`BudgetEmail` (= `AWS_ALPHA_SNS_ALARM_EMAIL`), `BudgetLimit`, `CreateBudget=true` (alpha only), `AllowMockAccess=false`, `AdminIpEmptyMeans=nobody`. Locally it detects the caller IP and passes `AdminIpWhitelist` (caller IP + `AWS_ALPHA_APIGW_ADMIN_IP_WHITELIST`); in CI (`CI=true`) it never passes `AdminIpWhitelist` (the stack keeps the previous list) and never prompts. Prints the parameters (secrets masked). |
| `deploy_website.sh` | `deploy_website.sh [--check-only]` | Checks `.env.alpha` (every `VITE_*` key of `.env.example`, no `CHANGE_ME`; `--check-only` stops here, no build, no cloud), builds with `npm run build -- --mode alpha`, then syncs in two passes: (1) the hashed `assets/` with `Cache-Control: public, max-age=31536000, immutable`; (2) `index.html` and the other root files (`robots.txt`, `favicon.svg`, `consent-defaults.js`) with `no-cache`. Both passes use `--delete` (the first deploy removes the landing files) and never touch `data/*`. Finally it invalidates `/index.html` and `/`. Needs `AWS_ALPHA_S3_BUCKET_WEBSITE` and `AWS_ALPHA_CLOUDFRONT_DISTRIBUTION_ID`. |
| `set_admin_ip.sh` | `set_admin_ip.sh [--ip A.B.C.D] [--stack pathsgames-alpha] [--region us-east-1] [--dry-run]` | **Replaces** the admin allow-list with this machine's public IP (logic `admin_ip_set_on_stack` in `code/scripts/lib/admin_ip.sh`, shared with `code/scripts/test/aws/aws_set_admin_ip.sh [dev|test]`) (one `/32` host, written as the bare IP because the authorizer compares plain addresses): `aws cloudformation update-stack --use-previous-template` with every other parameter `UsePreviousValue=true`, waits for `stack-update-complete` and prints the IP. The authorizer has no cache: access is immediate. |
| `backup_data.sh` | `backup_data.sh [--no-local]` | Wrapper of `code/scripts/prod/aws_dynamodb_backup_stage.sh alpha`: raw backup of `PathsGamesBackend-alpha` (strongly consistent scan, `items.jsonl.gz` + `table.json` + `manifest.json`) to S3 (`AWS_ALPHA_S3_BUCKET_BACKUP`, default samconfig `s3_bucket`, prefix `alpha/backup/<UTC timestamp>/`, SSE AES256) plus a local copy in `${PATHS_GAMES_BACKUP_DIR:-~/.paths.games/backups}/alpha/<ts>/` unless `--no-local`. Shared helpers in `code/scripts/lib/dynamo_backup.sh`. Runbook: §10. |
| `restore_data.sh` | `restore_data.sh --list \| --backup <YYYYMMDDTHHMMSSZ\|latest> [--include P#,..] [--exclude P#,..] [--dry-run] [--yes]` | Wrapper of `code/scripts/prod/aws_dynamodb_restore_stage.sh alpha` (which also accepts `--from-dir <dir>`): `--list` shows the backups with item count and table version; otherwise checks the sha256 and the source table, prints the plan (per PK prefix, ttl-expired rows skipped, version warning) and writes the rows back as they are with `BatchWriteItem`. `--dry-run` writes nothing; confirmation by typing the table name unless `--yes`. Runbook: §10. |

| Workflow | Triggers | Gate | Deploy |
|----------|----------|------|--------|
| `.github/workflows/alpha-deploy-website.yml` | push on `main` touching `code/frontend/react-game/**`; manual `workflow_dispatch` | `npm ci`, `npx vitest run` | writes `.env.alpha` from the variables, runs `deploy_website.sh` |
| `.github/workflows/alpha-deploy-backend-aws.yml` | push on `main` touching `code/backend/aws/**`; manual `workflow_dispatch` | Python 3.13, `pytest tests/` | `setup-sam`, runs `deploy_backend.sh --auto-confirm`; the script then invokes the smoke test (§11) and a failure fails the job |

Both use the Environment `alpha`, one `concurrency` group each (an in-flight deploy is never
cancelled) and the IAM user's access keys with the single `AWS_REGION` variable. Their order does
not matter.

## 7. One-time manual steps

1. `code/scripts/prod/aws_terraform_deploy.sh production plan` then `code/scripts/prod/aws_terraform_deploy.sh production apply`:
   production CSP (alpha API, Turnstile), the `pathsgames.com` redirect function.
2. Route 53: `api-alpha.paths.games` alias is created by the stack (custom domain + hosted zone);
   `paths.games`, `www.paths.games`, `pathsgames.com`, `www.pathsgames.com` must be aliases of the
   CloudFront distribution (`terraform output`).
3. Cloudflare dashboard → Turnstile → the alpha widget: add the hostname `paths.games`.
4. Billing console → Cost allocation tags: activate the user tag `Project` (data appears ~24 h later;
   the budget filter `user:Project$Paths.games.aws.alpha.serverless` / `…websites` needs it).
5. After the first backend deploy: confirm the SNS subscription email ("AWS Notification - Subscription Confirmation").

## 8. First-deploy order

1. Terraform production apply (§7.1): landing gone from the plan, CSP, redirect function.
2. `code/scripts/alpha/deploy_backend.sh`; confirm the SNS subscription email.
3. `code/scripts/alpha/set_admin_ip.sh` (admin API opens for the caller IP only).
4. Import the alpha story through the raw admin URL and publish the catalog with
   `POST /api/admin/stories/catalog` (writes `data/*` in `pathsgames-com`).
5. `code/scripts/alpha/deploy_website.sh` (removes the landing files, keeps `data/*`).
6. Complete the GitHub Environment `alpha` (§5), run both workflows once with `workflow_dispatch`,
   then remove the old repository-level `AWS_REGION` secret.
7. Check the post-deploy smoke test passed (§11); manual smoke test: guest login, story choice, match creation, a full gameplay cycle;
   `https://paths.games/?policy=privacy`, the redirect from `https://pathsgames.com/x?y=1`,
   the CloudWatch dashboard `pathsgames-alpha` and the alarms in `OK` / `INSUFFICIENT_DATA`.
8. Announce.

## 9. Restore runbook (PITR) and rollback

Point-in-time recovery is on for `PathsGamesBackend-alpha` (35 days). A restore always creates a
**new** table, while the stack uses the fixed name `PathsGamesBackend-alpha`. Run only in an emergency.

```bash
R=us-east-1; T=PathsGamesBackend-alpha; N=PathsGamesBackend-alpha-restore-$(date +%Y%m%d%H%M)
aws dynamodb describe-continuous-backups --region $R --table-name $T   # EarliestRestorableDateTime / LatestRestorableDateTime
# 1. restore to a NEW table (pick a UTC time before the incident, or --use-latest-restorable-time)
aws dynamodb restore-table-to-point-in-time --region $R --source-table-name $T --target-table-name $N \
  --restore-date-time 2026-10-20T10:00:00Z
aws dynamodb wait table-exists --region $R --table-name $N
# 2. verify: status ACTIVE, item count, a few known items
aws dynamodb describe-table --region $R --table-name $N --query 'Table.[TableStatus,ItemCount]'
aws dynamodb scan --region $R --table-name $N --select COUNT
aws dynamodb get-item --region $R --table-name $N --key '{"PK":{"S":"STORY#<uuid>"},"SK":{"S":"METADATA"}}'
```

3. Decide:
   - **(a) point the stack to the restored table** — not possible with a parameter or a redeploy:
     the template fixes `TableName`, and a changed name makes CloudFormation create a new table, it
     never adopts an existing one. It would need a template hotfix plus a CloudFormation resource
     import: do not use it for the alpha.
   - **(b) export the data back (recommended)** — copy the restored items into the live table; the
     stack, its name, PITR, TTL and deletion protection stay as they are. Items written after the
     restore time are kept unless they are deleted first.

     ```bash
     python3 - <<'PY'
     import boto3
     ddb = boto3.resource("dynamodb", region_name="us-east-1")
     src, dst = ddb.Table("PathsGamesBackend-alpha-restore-YYYYMMDDHHMM"), ddb.Table("PathsGamesBackend-alpha")
     kwargs, copied = {}, 0
     with dst.batch_writer() as batch:
         while True:
             page = src.scan(**kwargs)
             for item in page["Items"]:
                 batch.put_item(Item=item); copied += 1
             if "LastEvaluatedKey" not in page:
                 break
             kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]
     print("copied", copied)
     PY
     ```
   - **(b′) full replace (only if the live table is unusable)** — deletion protection must be
     switched off first; deleting a table with PITR keeps a system backup for 35 days.

     ```bash
     B=$(aws dynamodb create-backup --region $R --table-name $N --backup-name $N --query 'BackupDetails.BackupArn' --output text)
     aws dynamodb update-table --region $R --table-name $T --no-deletion-protection-enabled
     aws dynamodb delete-table --region $R --table-name $T && aws dynamodb wait table-not-exists --region $R --table-name $T
     aws dynamodb restore-table-from-backup --region $R --target-table-name $T --backup-arn "$B"
     aws dynamodb wait table-exists --region $R --table-name $T
     aws dynamodb update-continuous-backups --region $R --table-name $T --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true
     aws dynamodb update-time-to-live --region $R --table-name $T --time-to-live-specification Enabled=true,AttributeName=ttl
     aws dynamodb update-table --region $R --table-name $T --deletion-protection-enabled
     ```
     A restore does not copy PITR, TTL, tags or deletion protection: the commands above set them
     back; then redeploy the backend (`deploy_backend.sh`) so the stack is aligned again.
4. Clean up: `aws dynamodb delete-table --region $R --table-name $N` (a CLI-restored table has no
   deletion protection) once the live table is verified.

**Rollback** of a bad release: check out the previous tag (`git checkout v0.42.<z-1>`) and run
`deploy_backend.sh` and `deploy_website.sh` from it, or start both workflows with
`workflow_dispatch` on that tag. Data recovery is the runbook above. To recreate the whole stack from a backup see §10.

## 10. Full recreate of the alpha stack (backup → delete → redeploy → restore)

**Why.** Release 1.7.0 redefined the projections of GSI1/GSI2 (one `summary` map; GSI1 also `ts_update` and
`playMs`). CloudFormation cannot change the projection of an existing GSI in place and allows only one GSI
create/delete per update; an out-of-band `update-table` would cause drift. So the stack is deleted and
recreated (decision 11 of [Step06](../../../wiki/documentation_v1/Step06_UserProfileBackend.md): all data
lost, accepted, no backfill). For future index changes on live stages the Step06 rule applies: new index
name, switch the code, drop the old one (3 deploys, only if it fits the free units).

Region `us-east-1`, stack `pathsgames-alpha`, table `PathsGamesBackend-alpha`. Requirements: AWS CLI v2, `jq`, `gzip`, `sha256sum`.

**0. Prerequisites.**
- `.env` has `AWS_ALPHA_LAMBDA_BANNED_SUBJECT_PEPPER` with its own value (`openssl rand -base64 48`, never
  rotated; the stage script refuses an empty value or the committed default) and the other `AWS_ALPHA_*` keys.
- Optional `AWS_ALPHA_S3_BUCKET_BACKUP` (default: samconfig `s3_bucket` = `pathsgames-production-iac`, prefix
  `alpha/backup/<UTC timestamp>/`).
- Announce the downtime to the alpha testers: `api-alpha.paths.games` is down from the delete to the end of the deploy (roughly 10–20 min).

**1. Backup.**

```bash
code/scripts/alpha/backup_data.sh            # add --no-local to skip the local copy
code/scripts/alpha/restore_data.sh --list    # verify: the new folder shows its item count and table version
```

Strongly consistent full scan (page size 100, adaptive retries, `AWS_MAX_ATTEMPTS=10`, because alpha is
PROVISIONED at 10 RCU). It writes `items.jsonl.gz` (DynamoDB JSON Lines, one item per line, binary as
base64), `table.json` (describe-table) and `manifest.json` (stage, table, region, table `version` tag,
`createdAt`, item count, sha256). It checks the item count and uploads with SSE AES256, the manifest
**last**: a folder without it is incomplete. A local copy (mode 700/600) stays in
`${PATHS_GAMES_BACKUP_DIR:-~/.paths.games/backups}/alpha/<ts>/` unless `--no-local`. The PITR continuous
backups are deleted together with the table; this backup is not.

**2. Disable deletion protection.**

```bash
aws dynamodb update-table --region us-east-1 --table-name PathsGamesBackend-alpha --no-deletion-protection-enabled
```

**3. Delete the stack** (no script on purpose: `aws_backend_remove.sh` accepts only dev/test).

```bash
aws cloudformation delete-stack --stack-name pathsgames-alpha --region us-east-1
aws cloudformation wait stack-delete-complete --stack-name pathsgames-alpha --region us-east-1
```

Goes away: table, Lambdas, API Gateway, custom domain and the Route 53 `api-alpha` record, SNS topic and
alarms, dashboard. Stays: ACM certificate, CloudFront, S3 buckets (the site `data/*` included), Terraform
resources, the backup.

**4. Redeploy.** `code/scripts/alpha/deploy_backend.sh` creates the new table with the new GSIs; PITR and
deletion protection come back from the template.

**5. Post-deploy** (see §8): confirm the new SNS subscription email; `set_admin_ip.sh`; import the alpha
story and publish the catalog (`POST /api/admin/stories/catalog`), or restore the content from the backup
(step 6); run the smoke test (§11) and the manual check. `deploy_website.sh` and Terraform are not needed
unless the site changed.

**6. Restore (optional).** Always `--dry-run` first.

```bash
code/scripts/alpha/restore_data.sh --backup <ts|latest> --include "STORY#,KPI#" --dry-run
code/scripts/alpha/restore_data.sh --backup <ts|latest> --include "STORY#,KPI#"      # then for real
```

- The restore is **raw**: rows are written as they are, no schema upgrade (owner decision). The script prints
  a plan (counts per PK prefix, rows skipped by prefix, rows skipped because their `ttl` already expired) and
  **warns** when the backup's major.minor version differs from the table's `version` tag.
- Across a layout change (e.g. a backup taken on < 1.7.0 restored on >= 1.7.0) old rows miss what the new code
  needs: matches without the `summary` map, Google users without the `USERSTATE#` / `GOOGLE_USER_LIST` GSI
  keys, `GUEST_TOKEN#` holding the plain token instead of the hash, refresh tokens without `USER_SESSIONS#`.
  Admin lists, the player match list, guest resume and sessions break. In that case restore only content
  prefixes (as above); users, matches and tokens are recreated from scratch, as decided. A full restore (no
  `--include`) is meant for a recreate on the **same** version.
- Confirmation: type the table name, or pass `--yes`. Rows with the same PK/SK are overwritten; puts are
  idempotent, so if it stops, rerun the same command.
- Writes are `BatchWriteItem` of 25 with `UnprocessedItems` retried with backoff (10 attempts per chunk). On
  PROVISIONED 10 WCU a big restore is slow and the `dynamodb-throttles` alarm may fire (expected).
- After restoring: `POST /api/admin/cache/flush`, so warm Lambdas reload the stories.

**Security.** The backup holds personal data (emails, nicknames, `EMAIL#<email>` rows): the bucket must stay
private (SSE on). Delete the backups once no longer needed, and the local copy too:
`aws s3 rm --recursive s3://<bucket>/alpha/backup/<ts>/`. The IaC bucket is also reachable by the deploy
role; a dedicated bucket via `AWS_ALPHA_S3_BUCKET_BACKUP` is preferable.

## 11. Daily smoke test and its alarms (v1.1.0)

**What it does.** `pathsgames-alpha-SmokeTestFunction` (nested stack `template/smoke.yaml`) runs every day
at 04:42 UTC (EventBridge Scheduler, schedule group `pathsgames-alpha-smoke-test`) and after every
`deploy_backend.sh`. Checks, in order: website (`SmokeTestWebsiteUrl`), echo and version, story list and
detail, guest login, match created in-process (no Turnstile: the function has no secret), join, start,
info, locations, one movement, pass, sleep, and a clock check (the clock must advance). Its rows expire after 7 days (DynamoDB `ttl`) and stay visible in the
admin lists meanwhile. A slow call or a missing movable neighbour is only a `WARNING`. On failure the
function ends in error and publishes to the alarm topic (the `AWS_ALPHA_SNS_ALARM_EMAIL` subscribers).

**Run it by hand** (region `us-east-1`):

```bash
aws lambda invoke --region us-east-1 --function-name pathsgames-alpha-SmokeTestFunction \
  --invocation-type RequestResponse --cli-read-timeout 300 --cli-binary-format raw-in-base64-out \
  --payload '{"trigger":"deploy"}' /tmp/smoke.json && cat /tmp/smoke.json
aws logs tail /aws/lambda/pathsgames-alpha-SmokeTestFunction --region us-east-1 --since 1h   # SMOKE_SUMMARY, SMOKE_WARNING lines
```

**Alarm `pathsgames-alpha-smoke-failed`** (Errors >= 1 in a day): read `SMOKE_SUMMARY` in the log group
(`failedCheck`, `httpStatus`, `error`, per-step timings), fix the cause (site, API, deploy, data) and
re-run by hand; the alarm clears at the next good day. **Alarm `pathsgames-alpha-smoke-missing`** (no
invocation in a day): the schedule did not fire; check the schedule `pathsgames-alpha-smoke-test-daily` is
`ENABLED` and the stack deploy did not fail. To switch the test off, set `AWS_ALPHA_LAMBDA_SMOKE_TEST_ENABLED=false`
in `.env` and redeploy (schedule disabled, post-deploy run skipped); the alarms then report missing data.

**One-time setup after the V1 update.**
1. Re-run `code/scripts/prod/aws_create_policy_github_actions.sh --attach-user <user>`: the policy now has
   `scheduler:*` on the stack's schedule group and schedules, and `iam:PassRole` for `scheduler.amazonaws.com`.
2. Add by hand to the root `.env` (never committed; see `.env.example`): `AWS_ALPHA_LAMBDA_SMOKE_TEST_ENABLED`
   and `AWS_ALPHA_LAMBDA_SMOKE_WEBSITE_URL` (both optional, empty = default). The same keys exist for `BETA`,
   `PROD` and (`AWS_TEST_...`) for the test stack. The workflow passes neither key: in CI the samconfig/template values apply (enabled, `https://paths.games`).
3. First deploy: check the monitoring output `AlarmTopicArn` is not empty (it is `""` when
   `AWS_ALPHA_SNS_ALARM_EMAIL` is empty, and then there are no smoke alarms and no email).
