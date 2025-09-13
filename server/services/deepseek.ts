export async function generateDeepSeekResponse(prompt: string): Promise<string> {
  try {
    if (!process.env.DEEPSEEK_API_KEY) {
      throw new Error("DeepSeek API key not configured");
    }

    // DeepSeek API uses OpenAI-compatible format
    const response = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.DEEPSEEK_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 1000,
        stream: false
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`DeepSeek API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    
    if (data.choices && data.choices.length > 0) {
      return data.choices[0].message.content || "I apologize, but I couldn't generate a response at this time.";
    }

    throw new Error("No response received from DeepSeek");
  } catch (error) {
    console.error("DeepSeek API error:", error);
    throw new Error(`DeepSeek API error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}
