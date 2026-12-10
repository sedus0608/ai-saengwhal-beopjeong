'use strict';

// Vercel 서버리스 함수: /api/script, /api/verdict 요청을 처리한다 (vercel.json 의 rewrites 참고)
// API 키는 Vercel 프로젝트 설정의 환경변수(Environment Variables)에서 읽는다.

const { handleApi } = require('../lib/api');

module.exports = (req, res) => handleApi(req, res);
