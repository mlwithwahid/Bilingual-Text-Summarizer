from flask import Flask, request, jsonify
from flask_cors import CORS
import torch
import re
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM
from peft import PeftModel
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)


# ─────────────────────────────────────────────────────────────────────────────
# POST-PROCESSING
# ─────────────────────────────────────────────────────────────────────────────

def is_devanagari(text):
    return bool(re.search(r'[\u0900-\u097F]', text))


def fix_script_mixing(input_text, summary):
    """If input is English, remove ALL Devanagari characters from summary."""
    if not is_devanagari(input_text) and is_devanagari(summary):
        # Remove every Devanagari character
        summary = re.sub(r'[\u0900-\u097F]', '', summary)
        # Remove any leftover 's or s' artifacts from stripped words
        summary = re.sub(r"'\s*s\b", '', summary)
        summary = re.sub(r"\b's\b", '', summary)
        # Clean up spacing
        summary = re.sub(r'\s+', ' ', summary).strip()
        # Capitalize first letter
        if summary:
            summary = summary[0].upper() + summary[1:]
    return summary


def clean_repetition(text):
    text = re.sub(r'\b(\w+)\s+\1\b', r'\1', text, flags=re.IGNORECASE)
    words = text.split()
    cleaned, i = [], 0
    while i < len(words):
        found = False
        for phrase_len in range(5, 1, -1):
            if i + phrase_len * 2 <= len(words):
                p1 = ' '.join(words[i:i + phrase_len])
                p2 = ' '.join(words[i + phrase_len:i + phrase_len * 2])
                if p1.lower() == p2.lower():
                    cleaned.extend(words[i:i + phrase_len])
                    i += phrase_len * 2
                    found = True
                    break
        if not found:
            cleaned.append(words[i])
            i += 1
    return ' '.join(cleaned)


def enhance_summary_quality(raw_summary, input_text=""):
    text = raw_summary

    # Step 1: Fix script mixing
    if input_text:
        text = fix_script_mixing(input_text, text)

    # Step 2: Strip leaked instruction prefixes
    text = re.sub(r'\ba comprehensive summary\.?', '', text, flags=re.IGNORECASE)
    text = re.sub(r'\bwrite a comprehensive summary:?', '', text, flags=re.IGNORECASE)
    text = re.sub(r'\bsummarize:?', '', text, flags=re.IGNORECASE)

    # Step 3: Remove repetitions
    text = clean_repetition(text)

    # Step 4: Fix punctuation
    text = re.sub(r'[.]{2,}', '.', text)
    text = re.sub(r'[,]{2,}', ',', text)
    text = re.sub(r',\.', '.', text)

    # Step 5: Ensure proper sentence ending
    text = re.sub(r'([^.!?])\s*$', r'\1.', text)

    # Step 6: Final whitespace cleanup
    text = re.sub(r'\s+', ' ', text).strip()

    return text


# ─────────────────────────────────────────────────────────────────────────────
# MODEL
# ─────────────────────────────────────────────────────────────────────────────

class TextSummarizer:
    def __init__(self):
        self.model = None
        self.tokenizer = None
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        logger.info(f"Using device: {self.device}")

    def load_model(self):
        try:
            adapter_path = "./models/lora-adapter"

            logger.info("Loading tokenizer...")
            self.tokenizer = AutoTokenizer.from_pretrained(
                adapter_path, use_fast=False
            )

            logger.info("Loading base model: google/mt5-small")
            base_model = AutoModelForSeq2SeqLM.from_pretrained(
                "google/mt5-small",
                torch_dtype=torch.float32,
            )

            logger.info("Loading LoRA adapter...")
            self.model = PeftModel.from_pretrained(base_model, adapter_path)
            self.model.to(self.device)
            self.model.eval()

            logger.info("✓ Model loaded successfully!")
            return True

        except Exception as e:
            logger.error(f"✗ Error loading model: {str(e)}")
            return False

    def summarize(self, text):
        word_count = len(text.split())

        # Choose prefix based on input length
        prefix = "summarize:" if word_count < 150 else "Write a comprehensive summary:"
        input_text = f"{prefix} {text}"

        # Dynamic generation params
        min_len = 20 if word_count < 100 else 40 if word_count < 200 else 60
        num_beams = 4 if word_count < 150 else 6

        # Tokenize with correct prefix
        inputs = self.tokenizer(
            input_text,
            return_tensors="pt",
            max_length=512,
            truncation=True,
            padding=True,
        ).to(self.device)

        # Generate
        with torch.no_grad():
            outputs = self.model.generate(
                input_ids=inputs["input_ids"],
                attention_mask=inputs["attention_mask"],
                min_length=min_len,
                max_length=140,
                num_beams=num_beams,
                length_penalty=1.2,
                repetition_penalty=1.3,
                no_repeat_ngram_size=2,
                early_stopping=True,
                do_sample=False,
            )

        raw_summary = self.tokenizer.decode(outputs[0], skip_special_tokens=True)
        return enhance_summary_quality(raw_summary, input_text=text)


# ─────────────────────────────────────────────────────────────────────────────
# STARTUP
# ─────────────────────────────────────────────────────────────────────────────

summarizer = TextSummarizer()

print("\n" + "=" * 50)
print("🚀 Starting Bilingual Text Summarizer API")
print("=" * 50)
print("📍 Server : http://localhost:5000")
print("📍 Health : http://localhost:5000/health")
print("=" * 50 + "\n")

summarizer.load_model()


# ─────────────────────────────────────────────────────────────────────────────
# ROUTES
# ─────────────────────────────────────────────────────────────────────────────

@app.route("/")
def home():
    return jsonify({
        "message": "Bilingual Text Summarizer API is running!",
        "status": "healthy",
        "model_loaded": summarizer.model is not None,
    })


@app.route("/health")
def health():
    return jsonify({
        "status": "healthy",
        "model_loaded": summarizer.model is not None,
        "device": str(summarizer.device),
    })


@app.route("/api/summarize", methods=["POST"])
def summarize():
    try:
        data = request.get_json()

        if not data or "text" not in data:
            return jsonify({"success": False, "error": "No text provided"}), 400

        text = data["text"].strip()

        if len(text) < 50:
            return jsonify({
                "success": False,
                "error": "Text must be at least 50 characters",
            }), 400

        if len(text) > 5000:
            return jsonify({
                "success": False,
                "error": "Text too long. Maximum 5000 characters",
            }), 400

        if summarizer.model is None:
            return jsonify({
                "success": False,
                "error": "Model not loaded. Please restart the server.",
            }), 503

        summary = summarizer.summarize(text)

        return jsonify({
            "success": True,
            "summary": summary,
            "original_length": len(text),
            "summary_length": len(summary),
        })

    except Exception as e:
        logger.error(f"API Error: {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)