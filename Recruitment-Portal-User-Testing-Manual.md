# Recruitment Portal — User Testing Manual

## 1. Your sign-in details

Open your Recruitment Portal address and add /admin. Enter your assigned admin email and password, then select **Email me a sign-in code**. Enter the six-digit code from your inbox within 10 minutes.

## 2. What the portal does

Staff publish vacancies. Candidates activate an account, complete their profile and apply. Recruiters review applications and update their status. Administrators manage accounts, assign recruiters and oversee applications.

## 3. Site map

| Who | Pages |
|---|---|
| Visitors | Home `/`, Vacancies `/jobs`, Register `/register` |
| Candidates | Sign in `/login`, Profile `/profile`, Applications dashboard `/dashboard` |
| Recruiters | Sign in `/login`, Overview `/recruiter`, Vacancies `/recruiter/jobs` |
| Administrators | Sign in and overview `/admin`, Users and roles `/admin/users`, Recruiter assignments `/admin/jobs`, Applications oversight `/admin/applications` |

## 4. Test the full workflow

1. **Administrator.** Sign in with your email code. Open **Create vacancy**, publish a test vacancy and assign a test recruiter under **Recruiter assignments**. Confirm the vacancy appears on the public **Vacancies** page.
2. **Candidate.** In a separate browser session, register with a test email, open the activation link and sign in. Complete your profile, open the vacancy and submit the required documents. Your dashboard should show **Submitted**.
3. **Recruiter.** Sign in as the assigned recruiter. Open the vacancy’s applications, review the documents and shortlist the candidate. Confirm the new status appears in the candidate dashboard and **Applications oversight**.
4. **Administrator.** In **Users and roles**, deactivate the test candidate and confirm they lose access. Reactivate the account and confirm the candidate can sign in again.

## 5. Email notifications

| Event | Who receives the email |
|---|---|
| Candidate registers | Candidate receives an activation link |
| Admin requests a sign-in code | Administrator receives a one-time code |
| Candidate applies | Candidate receives confirmation. Active administrators and the assigned recruiter receive a new application notice. |
| Candidate is shortlisted | Candidate receives a shortlist notice |

## 6. Quick checklist

- [ ] Public vacancies and job details load.
- [ ] Administrator can sign in with an email code and sign out.
- [ ] A vacancy can be published and assigned.
- [ ] A candidate can activate their account and apply.
- [ ] Recruiter status updates appear for the candidate and administrator.
- [ ] Expected emails arrive.
- [ ] Account deactivation and reactivation work.

## 7. Current limits

Required documents vary by vacancy. The portal tracks **Submitted**, **Under review**, **Shortlisted** and **Rejected**. Staff coordinate interviews and offers separately.

## 8. If something goes wrong

Record the page address, your account role, what you did, what you expected and what happened. Include the error message or a screenshot with personal details covered. For missing emails, check Spam or Junk and note when you triggered the email.
