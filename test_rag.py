import requests

BASE_URL = "http://127.0.0.1:5000"

def test_upload():
    print("Testing document upload...")
    url = f"{BASE_URL}/upload"
    files = {'file': open('sample_test.txt', 'rb')}
    
    try:
        response = requests.post(url, files=files)
        print(f"Status: {response.status_code}")
        print(f"Response: {response.json()}")
        return response.status_code == 200
    except Exception as e:
         print(f"Upload failed: {e}")
         return False
         
def test_chat():
    print("\nTesting chat with Gemini RAG...")
    url = f"{BASE_URL}/chat"
    base_query = {"query": "What is in the text file?"}
    
    try:
        response = requests.post(url, json=base_query)
        print(f"Status: {response.status_code}")
        print(f"Response: {response.json()['answer']}")
    except Exception as e:
         print(f"Chat failed: {e}")

if __name__ == "__main__":
    if test_upload():
        test_chat()
