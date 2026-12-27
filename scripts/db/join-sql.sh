#!/bin/sh
# supabase/migrations를 번호 순서대로 이어 붙여 supabase/setup.sql을 만든다
cd "$(dirname "$0")/../.." || exit 1
{
  echo "-- supabase/migrations의 파일을 번호 순서대로 이어 붙인 것. 새 프로젝트에 이 파일 하나만 실행하면 된다. 다시 만들기: npm run sql"
  for f in supabase/migrations/*.sql; do echo; echo "-- $(basename "$f")"; cat "$f"; done
  echo; echo "-- scores.sql"; cat supabase/scores.sql
} > supabase/setup.sql
