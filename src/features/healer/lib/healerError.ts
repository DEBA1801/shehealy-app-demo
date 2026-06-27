export function beautifyErrorMessage(message: string): string {
  if (!message) {
    return 'Something went wrong. Please try again.';
  }

  const lowerMessage = message.toLowerCase();

  if (
    lowerMessage.includes('violates not-null constraint') &&
    lowerMessage.includes('fee_amount')
  ) {
    return 'Please enter your consultation fee. This is a required field.';
  }

  if (lowerMessage.includes('violates not-null constraint')) {
    return 'Some required fields are missing. Please review and fill in all mandatory fields.';
  }

  if (lowerMessage.includes('violates unique constraint')) {
    return 'A profile with these details already exists.';
  }

  if (lowerMessage.includes('foreign key constraint')) {
    return 'A referenced record was not found. Please refresh the page and try again.';
  }

  if (
    lowerMessage.includes('supabase request timed out') ||
    lowerMessage.includes('timed out')
  ) {
    return 'The connection timed out while saving your profile. Please check your internet connection and try again.';
  }

  return message;
}
