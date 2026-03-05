# 🌐 Bilingual AI Text Summarizer

> An end-to-end NLP web application that performs **abstractive text summarization** in both **English and Hindi** using a LoRA fine-tuned mT5-small model — served via a Flask REST API and a custom Vanilla JS frontend.

---

## 📸 Screenshots

| English Summary | Hindi Summary |
|---|---|
| ![English](./assets/english_summary.png) | ![Hindi](./assets/hindi_summary.png) |

---

## 🚀 Live Demo
> 🔗 **[Coming Soon — Deploying on Render]**

---

## 🧠 What It Does

- Accepts raw text input in English or Hindi (up to 10,000 characters)
- Automatically detects input language via Devanagari script detection
- Generates an **abstractive summary** — the model rewrites the content, not just extracts sentences
- Returns concise output with copy-to-clipboard and `.txt` download options
- Handles both short paragraphs and long articles via dynamic generation config

---

## 🏗️ Project Architecture

```
Bilingual-Text-Summarizer/
│
├── frontend/
│   ├── index.html        # Main UI
│   ├── style.css         # Styling
│   └── app.js            # Async fetch logic, language detection
│
├── backend/
│   ├── models/
│   │   └── lora-adapter/ # LoRA adapter weights (not pushed — see below)
│   ├── app.py            # Flask API server
│   └── requirements.txt  # Python dependencies
│
├── assets/               # Screenshots for README
│   ├── english_summary.png
│   └── hindi_summary.png
│
├── .gitignore
└── README.md
```

---

## ⚙️ Tech Stack

| Layer | Technology |
|---|---|
| Base Model | `google/mt5-small` (Multilingual T5) |
| Fine-Tuning Method | LoRA via `peft` library |
| Backend | Flask + Flask-CORS |
| Frontend | Vanilla HTML5 / CSS3 / JavaScript |
| Inference | PyTorch (CPU/GPU) |
| Deployment | Render |

---

## 🔬 Model Details

The core of this project is a **LoRA-adapted mT5-small** trained on a custom English-Hindi filtered dataset with ultra-strict quality filters to remove noisy samples.

### LoRA Configuration

| Parameter | Value | Reason |
|---|---|---|
| Rank (r) | 48 | High enough to capture bilingual nuances |
| Alpha | 96 | 2:1 ratio for stable scaling |
| Target Modules | `["q", "k", "v", "o", "wi", "wo"]` | All attention + FFN layers |
| Dropout | 0.05 | Prevents overfitting |
| Epochs | 3 | With early stopping |

### Evaluation Metrics

| Metric | Score |
|---|---|
| ROUGE-1 | 0.1200 |
| ROUGE-L | 0.0920 |
| BLEU | 0.0138 |

> **Note on scores:** Low ROUGE/BLEU is expected for abstractive summarization — the model paraphrases rather than copying, which these metrics penalize. The summaries are evaluated by fluency and coherence, not n-gram overlap.

---

## 🖥️ Run Locally

### 1. Clone the repo
```bash
git clone https://github.com/mlwithwahid/Bilingual-Text-Summarizer.git
cd Bilingual-Text-Summarizer
```

### 2. Set up the backend
```bash
cd backend
pip install -r requirements.txt
```

### 3. Add your LoRA adapter
Place your fine-tuned LoRA adapter folder at:
```
backend/models/lora-adapter/
```
> ⚠️ Model weights are not included in this repo due to GitHub's 100MB file size limit.

### 4. Start the Flask server
```bash
python app.py
```
Server runs at `http://localhost:5000`

### 5. Open the frontend
Open `frontend/index.html` directly in your browser — no extra setup needed.

---

## 📡 API Reference

### `POST /api/summarize`

**Request Body:**
```json
{
  "text": "Your long text here..."
}
```

**Response:**
```json
{
  "success": true,
  "summary": "Concise summary here.",
  "original_length": 655,
  "summary_length": 137
}
```

**Validation rules:**
- Minimum: 50 characters
- Maximum: 5000 characters

### `GET /health`
Returns model load status and device info.

---

## ✨ Key Features

- **Automatic Language Detection** — JS detects Devanagari script in real time and labels input accordingly
- **Dynamic Generation Config** — `min_length` and `num_beams` scale with input length for better quality
- **Script Mixing Fix** — Post-processing ensures English input never produces Hindi characters in output
- **Asynchronous Processing** — Loading spinner + error-retry logic via Fetch API
- **Output Management** — Copy to clipboard or download summary as `.txt`
- **Parameter-Efficient Design** — LoRA fine-tuning means the model runs on CPU without enterprise GPU

---

## 📄 License
MIT License — feel free to use and build on this.

---

## 👤 Author

**Shaikh Abdul Wahid**  
BTech Computer Science (AI/ML) — 7th Semester  
- 🐙 GitHub: [@mlwithwahid](https://github.com/mlwithwahid)  
- 💼 LinkedIn: [shaikh-abdul-wahid](https://www.linkedin.com/in/shaikh-abdul-wahid-78a13a2b5)
