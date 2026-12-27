# ServoLend 💸

> An AI-powered lending platform that revolutionizes the loan processing experience for both financial institutions and borrowers.

---

![servolend repo cover](https://github.com/user-attachments/assets/27be34cb-fc0f-4a1a-8371-9d495ab0f74f)

## 🛠️ Built With

### Frontend & Design
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Lucide](https://img.shields.io/badge/Lucide-40E0D0?style=for-the-badge&logo=lucide&logoColor=white)](https://lucide.dev/)
[![Lottie](https://img.shields.io/badge/Lottie-FF69B4?style=for-the-badge&logo=airbnb&logoColor=white)](https://airbnb.design/lottie/)

### Backend & API
[![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Express.js](https://img.shields.io/badge/Express.js-404D59?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Uvicorn](https://img.shields.io/badge/Uvicorn-2E303E?style=for-the-badge&logo=python&logoColor=white)](https://www.uvicorn.org/)

### Machine Learning & Data Science
[![NumPy](https://img.shields.io/badge/NumPy-013243?style=for-the-badge&logo=numpy&logoColor=white)](https://numpy.org/)
[![Pandas](https://img.shields.io/badge/Pandas-150458?style=for-the-badge&logo=pandas&logoColor=white)](https://pandas.pydata.org/)
[![Seaborn](https://img.shields.io/badge/Seaborn-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://seaborn.pydata.org/)
[![Matplotlib](https://img.shields.io/badge/Matplotlib-11557c?style=for-the-badge&logo=python&logoColor=white)](https://matplotlib.org/)
[![scikit-learn](https://img.shields.io/badge/scikit--learn-F7931E?style=for-the-badge&logo=scikit-learn&logoColor=white)](https://scikit-learn.org/)
[![Pickle](https://img.shields.io/badge/Pickle-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://docs.python.org/3/library/pickle.html)

### AI & Analytics
[![LangChain](https://img.shields.io/badge/LangChain-3178C6?style=for-the-badge&logo=chainlink&logoColor=white)](https://langchain.org/)
[![Gemini](https://img.shields.io/badge/Gemini-8E75B2?style=for-the-badge&logo=google&logoColor=white)](https://deepmind.google/technologies/gemini/)
[![Jupyter](https://img.shields.io/badge/Jupyter-F37626?style=for-the-badge&logo=jupyter&logoColor=white)](https://jupyter.org/)

### Development & Deployment Tools
[![Google Auth](https://img.shields.io/badge/Google_Auth-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://developers.google.com/identity)
[![Axios](https://img.shields.io/badge/Axios-5A29E4?style=for-the-badge&logo=axios&logoColor=white)](https://axios-http.com/)
[![Postman](https://img.shields.io/badge/Postman-FF6C37?style=for-the-badge&logo=postman&logoColor=white)](https://www.postman.com/)
[![Vercel](https://img.shields.io/badge/Vercel-000?style=for-the-badge&logo=vercel&logoColor=white)](https://servolend-ai.vercel.app)
[![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/)
[![Notion](https://img.shields.io/badge/Notion-000000?style=for-the-badge&logo=notion&logoColor=white)](https://www.notion.so/)

## ✨ Key Features

### 🏦 For Financial Institutions
- **Automated Processing**
  - Reduce manual work by 80% with AI-powered automation
  - Streamline loan application workflows
- **Cost Reduction**
  - Lower operational costs by up to 60% through digitization
  - Optimize resource allocation
- **Risk Management**
  - Advanced analytics for better risk assessment
  - Predictive modeling for default prevention
- **Compliance**
  - Automatic regulatory compliance checks and updates
  - Real-time regulation monitoring

### 👥 For Borrowers
- **Quick Approvals**
  - Get loan decisions in minutes, not days
  - Streamlined application process
- **Transparent Process**
  - Real-time updates and clear progress tracking
  - Detailed status notifications
- **Better Rates**
  - Competitive interest rates through smart matching
  - Personalized loan offers
- **Digital Experience**
  - Paperless process with digital document signing
  - Intuitive user interface

## 📂 Project Structure

```
chahatkesh-servolend-hacktu/
├── api/                 # Vercel entrypoints: Express and FastAPI
├── client/               # Web application (React with Vite)
├── client_mobile/       # Mobile application (Flutter)
├── ml-services/         # Legacy standalone services (not deployed)
├── model/              # ML model and datasets
└── server/             # Backend server (Node.js)
```

## 🚀 Getting Started

### Prerequisites
- Node.js 24 LTS
- Flutter SDK
- Python 3.12 (for inference); macOS also needs OpenMP (`brew install libomp`)
- npm

### Step-by-Step Installation

1. **Clone the Repository**
```bash
git clone https://github.com/chahatkesh/servolend-hacktu.git
cd servolend-hacktu
```

2. **Web Application Setup**
```bash
cd client
npm install
```

3. **Server Setup**
```bash
cd ../server
npm install
```

4. **Mobile App Setup**
```bash
cd ../client_mobile/servolend_ai
flutter pub get
```

## ⚙️ Configuration

1. Create `.env` files in both `client` and `server` directories
2. Configure the following environment variables:

```env
# Server
PORT=3000
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb_url
JWT_SECRET=your_random_secret
GOOGLE_CLIENT_ID=google_client_id
NODE_ENV=development
PREDICTION_URL=http://127.0.0.1:8000/api/ml/predict
ANALYSIS_URL=http://127.0.0.1:8000/api/ml/analyse
ML_SERVICE_TOKEN=generate_a_random_local_secret

# Client
VITE_GOOGLE_CLIENT_ID=google_client_id
```

## Production deployment

The [web app](https://servolend-ai.vercel.app), Express API and Python ML function share one Vercel project, `servolend-ai`, rooted at the repository root. Vite proxies `/api` locally. In production, `vercel.json` serves `client/dist`, routes `/api/ml/*` to `api/ml.py`, other `/api/*` and `/health` requests to `api/index.js`, and falls back to the SPA for client routes.

- [GitHub Actions](https://github.com/chahatkesh/servolend-hacktu/actions/workflows/production.yml) installs both lockfiles, tests the API and builds the SPA for PRs and pushes to `main`. Only successful `main` runs can deploy. The `vercel-production` environment needs `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` variables and a project-scoped `VERCEL_TOKEN` secret. Without the token the workflow reports a skipped release. Run **Run workflow** on `main` after setting it. Keep Vercel Git auto-deploy off.
- Set the above variables in Vercel Production except `PORT` and `NODE_ENV`. Set `CLIENT_URL` to `https://servolend-ai.vercel.app`. Use this same origin for `PREDICTION_URL` (`/api/ml/predict`) and `ANALYSIS_URL` (`/api/ml/analyse`), including the full URL in each variable. Store `MONGODB_URI`, `JWT_SECRET` and a separate random `ML_SERVICE_TOKEN` as sensitive variables. The two Google IDs must match. Add the exact `CLIENT_URL` to the OAuth client's **Authorized JavaScript origins**. Never put private keys in `VITE_*`.
- From a clean, tested checkout linked with `vercel link --project servolend-ai`, manual release is `vercel deploy --prod --env DEPLOY_REVISION=$(git rev-parse HEAD)`. Verify with `node .github/smoke.mjs "$(git rev-parse HEAD)"`. `/health` is liveness; `/api/ready` checks the database connection. To roll back, promote a known-good deployment with `vercel promote <deployment-url>`.
- New documents arrive in 4 MiB chunks and are stored separately from user profiles in MongoDB. Incomplete uploads expire. Legacy Render disk files **are not copied**; recover them from the old service or request re-upload before retiring it.
- Web and mobile clients use the authenticated `/api/user/predict` and `/api/user/analyse` routes. Only Express calls the private `/api/ml/*` routes. Both use the same CPU classifier and scaler, without the training CSV or notebook. Analysis uses Gemini through Vercel AI Gateway with the deployment's OIDC identity and consumes AI credits. Override `ANALYSIS_MODEL` to choose another compatible model. No Google OAuth secret or personal Vercel token belongs in the Python runtime.
- AI Gateway may require team billing verification even for free credits. If the gateway denies access, analysis returns HTTP 503 while prediction remains independent. The live smoke checks verify authentication, not successful paid completions.
- Tests compare synthetic predictions with the former service. This checks migration parity, not model validity: the notebook and deployed model feature mappings differ. Do not use these scores for real credit decisions.
- Flutter defaults to the Vercel origin and accepts `--dart-define=API_ORIGIN=https://your-domain`. Existing installations require a new build and sign-in. Neither mobile releases nor model training are part of this workflow.
- The existing demo admin login is client-side only. Listing borrowers or applications requires a real authenticated account with `role: ADMIN` in MongoDB. Do not treat demo sign-in or model scores as production lending controls.

## 🎯 Running the Application

### Python inference and analysis
From the repository root, in a separate terminal, export the same local `ML_SERVICE_TOKEN` as in `server/.env`. For local Gemini calls only, also export `AI_GATEWAY_API_KEY` or a development `VERCEL_OIDC_TOKEN`. Tests do not require credentials.

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt uvicorn
python -m unittest discover -s tests -v
python -m uvicorn api.ml:app --port 8000
```

### Web Application
```bash
cd client
npm run dev
```

### Server
```bash
cd server
npm run dev
```

### Mobile Application
```bash
cd client_mobile/servolend_ai
flutter run
```

## 🔒 Security Features

- Bank-grade encryption for data protection
- JWT-based authentication
- Role-based access control
- Secure document handling
- Regular security audits

## 📱 Mobile Application Features

- Intuitive loan application process
- Document scanning and verification
- Real-time application status
- Push notifications
- Biometric authentication

## 👥 Meet the Team

- **Frontend Development**
  - [Harshvardhan Agarwal](https://github.com/Harshvardhan-91)
  - [Chahat Kesharwani](https://github.com/chahatkesh)
- **Backend Development**
  - [Chahat Kesharwani](https://github.com/chahatkesh)
- **Machine Learning**
  - [Ratinderdeep Singh](https://github.com/iamratinder)
- **Mobile Development**
  - [Jagjit Singh](https://github.com/jagjit0306)
- **Presentation**
  - [Saksham Gupta](https://github.com/saksham640)


## Contributors
![Contributors](https://contrib.rocks/image?repo=chahatkesh/servolend-hacktu)



## 📬 Contact & Support

Need help? Reach out to us:
- 📧 Email: ckesharwani4@gmail.com
- 🌐 Website: https://servolend-ai.vercel.app

---

Made with ❤️ by Team Rio
