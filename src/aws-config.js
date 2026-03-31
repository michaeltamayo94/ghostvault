import { Amplify } from 'aws-amplify';

Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: 'eu-west-3_LS2TDa7VW',
      userPoolClientId: '640br95d6d5ehjh43jffk3l3cm',
      region: 'eu-west-3',
    }
  }
});