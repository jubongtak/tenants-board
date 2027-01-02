let onPurpose = false;

// 앱이 직접 하는 로그아웃. 그 밖의 로그아웃(만료 등)과 구분해 이유를 안내하기 위함
export async function signOutOnPurpose(client) {
  onPurpose = true;
  try {
    return await client.auth.signOut();
  } finally {
    onPurpose = false;
  }
}

export const isUnexpectedSignOut = (event) => event === 'SIGNED_OUT' && !onPurpose;
