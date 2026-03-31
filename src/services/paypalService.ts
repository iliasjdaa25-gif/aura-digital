
/**
 * PayPal Service
 * Handles communication with the backend PayPal API
 */

export interface PayPalOrderResponse {
  id: string;
}

export interface PayPalCaptureResponse {
  status: string;
  id: string;
  accountData?: string;
}

export const paypalService = {
  /**
   * Create a PayPal order by calling the backend API
   */
  async createOrder(amount: number, description: string): Promise<string> {
    const apiUrl = `${window.location.origin}/api/paypal/create-order`;
    console.log(`[PayPalService] Calling create-order: ${apiUrl}`, { amount, description });

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ amount, description }),
      });

      const contentType = response.headers.get("content-type");
      
      if (!response.ok) {
        let errorMessage = `HTTP Error ${response.status}`;
        if (contentType && contentType.includes("application/json")) {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } else {
          const errorText = await response.text();
          console.error("[PayPalService] Non-JSON error response:", errorText);
          errorMessage = `Server error (non-JSON): ${errorText.substring(0, 100)}`;
        }
        throw new Error(errorMessage);
      }

      if (!contentType || !contentType.includes("application/json")) {
        const text = await response.text();
        console.error("[PayPalService] Expected JSON but got:", text);
        throw new Error(`Server returned non-JSON response: ${text.substring(0, 100)}`);
      }

      const data: PayPalOrderResponse = await response.json();
      console.log("[PayPalService] Order created successfully:", data.id);
      return data.id;
    } catch (error) {
      console.error("[PayPalService] createOrder failed:", error);
      throw error;
    }
  },

  /**
   * Capture a PayPal order by calling the backend API
   */
  async captureOrder(orderID: string, productId?: string): Promise<PayPalCaptureResponse> {
    const apiUrl = `${window.location.origin}/api/paypal/capture-order`;
    console.log(`[PayPalService] Calling capture-order: ${apiUrl}`, { orderID, productId });

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ orderID, productId }),
      });

      const contentType = response.headers.get("content-type");

      if (!response.ok) {
        let errorMessage = `HTTP Error ${response.status}`;
        if (contentType && contentType.includes("application/json")) {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } else {
          const errorText = await response.text();
          console.error("[PayPalService] Non-JSON error response:", errorText);
          errorMessage = `Server error (non-JSON): ${errorText.substring(0, 100)}`;
        }
        throw new Error(errorMessage);
      }

      if (!contentType || !contentType.includes("application/json")) {
        const text = await response.text();
        console.error("[PayPalService] Expected JSON but got:", text);
        throw new Error(`Server returned non-JSON response: ${text.substring(0, 100)}`);
      }

      const data: PayPalCaptureResponse = await response.json();
      console.log("[PayPalService] Order captured successfully:", data);
      return data;
    } catch (error) {
      console.error("[PayPalService] captureOrder failed:", error);
      throw error;
    }
  },

  /**
   * Check if the API is reachable
   */
  async checkHealth(): Promise<boolean> {
    try {
      const response = await fetch(`${window.location.origin}/api/health`);
      return response.ok;
    } catch (error) {
      console.error("[PayPalService] Health check failed:", error);
      return false;
    }
  }
};
