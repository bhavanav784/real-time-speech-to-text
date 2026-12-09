# real-time-speech-to-text

Real-time multilingual speech-to-text application

# SpeechFlow – Real-Time Multilingual Speech-to-Text

SpeechFlow is a real-time multilingual speech recognition application that converts spoken audio into text. It supports English, Hindi and Kannada, including mixed-language speech such as Hindi-English and Kannada-English.

## Features

- Real-time speech-to-text transcription.
- Multilingual speech recognition.
- Hindi-English and Kannada-English code-switching support.
- Automatic language detection.
- Live transcription using WebSockets.
- Speech recognition powered by Faster-Whisper.
- React-based user interface.
- Node.js and Express backend.
- Python FastAPI speech recognition service.

## Technology Stack

| Component          | Technologies                    |
| ------------------ | ------------------------------- |
| Frontend           | React, Vite, JavaScript         |
| Backend            | Node.js, Express.js             |
| Speech Service     | Python, FastAPI, Faster-Whisper |
| Communication      | REST API, WebSockets            |
| Speech Recognition | Faster-Whisper                  |

## Project Structure

```text
real-time-speech-to-text/
│
├── frontend/          # React frontend application
├── backend/           # Node.js and Express backend
├── speech-service/    # Python speech recognition service
├── README.md
└── .gitignore
```

## Requirements

- Node.js 18.11 or later
- npm
- Python 3.10, 3.11 or 3.12
- Internet connection for the initial Whisper model download

Python 3.12 is recommended.

##
