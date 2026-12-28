// import http from 'k6/http';
// import { sleep, check } from 'k6';

// // Traffic plan: slowly increase users, then reduce
// export const options = {
//   stages: [
//     { duration: '30s', target: 20 },   // 20 users
//     { duration: '1m', target: 50 },    // 50 users
//     { duration: '1m', target: 100 },   // 100 users
//     { duration: '30s', target: 0 },    // stop
//   ],
// };

// export default function () {
//   // Home page test
//   const res = http.get('http://localhost:30080/');
//   check(res, { 'status is 200': (r) => r.status === 200 });
//   sleep(1);
// }