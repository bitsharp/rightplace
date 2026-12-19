import { Redirect } from 'expo-router';

// rightplace://friends/requests (push and external links): the requests live on the People screen (Dec 2026).
export default function FriendRequestsLink() {
  return <Redirect href="/friends/people" />;
}
