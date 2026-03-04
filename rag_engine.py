import os
from langchain_community.document_loaders import PyPDFLoader, TextLoader
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings
from langchain_chroma import Chroma
from langchain.chains import create_retrieval_chain
from langchain.chains.combine_documents import create_stuff_documents_chain
from langchain_core.prompts import ChatPromptTemplate
from langchain_community.embeddings import HuggingFaceEmbeddings
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Check for API Key
if not os.environ.get("GOOGLE_API_KEY") or os.environ.get("GOOGLE_API_KEY") == "your_gemini_api_key_here":
    print("WARNING: GOOGLE_API_KEY environment variable not set correctly.")

# Configuration
CHROMA_PATH = "chroma_db"
# Local HuggingFace Embedding Model
EMBEDDING_MODEL = "all-MiniLM-L6-v2"
# Using the stable Gemini 2.5 Flash model
LLM_MODEL = "gemini-2.5-flash" 

# Initialize embeddings and DB globally (creates if it doesn't exist)
try:
    embeddings = HuggingFaceEmbeddings(model_name=EMBEDDING_MODEL)
    vector_store = Chroma(persist_directory=CHROMA_PATH, embedding_function=embeddings)
    llm = ChatGoogleGenerativeAI(model=LLM_MODEL, temperature=0.2)
except Exception as e:
    print(f"Error initializing AI engines: {e}")
    embeddings = None
    vector_store = None
    llm = None

# Define the RAG prompt template
system_prompt = (
    "You are an assistant for question-answering tasks. "
    "Use the following pieces of retrieved context to answer the question. "
    "If you don't know the answer, say that you don't know. "
    "Use three sentences maximum and keep the answer concise."
    "\n\n"
    "{context}"
)

prompt = ChatPromptTemplate.from_messages([
    ("system", system_prompt),
    ("human", "{input}"),
])

def process_document(file_path):
    """
    Extracts text from a document, chunks it, and adds it to the vector store.
    Supports PDF and TXT files.
    """
    if not vector_store:
        raise ValueError("Vector store not initialized. Check your GOOGLE_API_KEY.")

    # 1. Load Document
    if file_path.endswith('.pdf'):
        loader = PyPDFLoader(file_path)
    elif file_path.endswith('.txt'):
        loader = TextLoader(file_path, encoding='utf-8')
    else:
        raise ValueError("Unsupported file type")

    documents = loader.load()

    # 2. Split Text into Chunks
    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=200,
        length_function=len,
        is_separator_regex=False,
    )
    chunks = text_splitter.split_documents(documents)

    # 3. Add to Vector Store (Chroma DB will automatically persist)
    if chunks:
        vector_store.add_documents(chunks)
        print(f"Added {len(chunks)} chunks to Chroma DB.")
    
    return len(chunks)

def ask_question(query):
    """
    Queries the vector store for relevant chunks and uses the LLM to generate an answer.
    """
    if not query:
         return "Please provide a question."
         
    if not vector_store or not llm:
        return "The AI engine is not properly initialized. Please check your GOOGLE_API_KEY."
         
    # Check if vector store has documents
    if vector_store._collection.count() == 0:
        return "I don't have any documents loaded yet. Please upload a document first."

    # Use the LCEL chain builder
    question_answer_chain = create_stuff_documents_chain(llm, prompt)
    # create retriever
    retriever = vector_store.as_retriever(search_kwargs={"k": 4})
    rag_chain = create_retrieval_chain(retriever, question_answer_chain)

    try:
         # Invoke the chain
         response = rag_chain.invoke({"input": query})
         return response["answer"]
    except Exception as e:
         print(f"Error generating answer: {e}")
         return f"Sorry, I encountered an error while processing your request: {e}"
