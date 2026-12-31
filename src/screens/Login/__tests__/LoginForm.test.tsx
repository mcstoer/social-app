import {act, useState} from 'react'
import {fireEvent, render, screen} from '@testing-library/react-native'

import {type LoginResponse} from '#/lib/verus/requests/login'
import {type PostLoginStep} from '#/state/shell/post-login-steps'
import {LoginForm} from '../LoginForm'

const mockLogin = jest.fn()
const mockStartPostLoginSteps = jest.fn<void, [PostLoginStep[]]>()
const mockProcessLoginResponse = jest.fn()
const mockVerusIdInterface = {}
let mockSendWalletResponse = () => {}

jest.mock('@lingui/react', () => ({
  useLingui: () => ({_: (value: {message: string}) => value.message}),
  Trans: ({message}: {message?: string}) => message ?? null,
}))
jest.mock('#/env', () => ({IS_IOS: false, IS_NATIVE: true, IS_WEB: false}))
jest.mock('#/env/verussky', () => ({
  VERUSSKY_CONFIG: {defaultLoginVerusid: true},
}))
jest.mock('#/logger', () => ({logger: {debug: jest.fn(), warn: jest.fn()}}))
jest.mock('#/lib/constants', () => ({
  BSKY_SERVICE: 'https://bsky.social',
  DEFAULT_SERVICE: 'https://bsky.social',
  HITSLOP_10: 10,
}))
jest.mock('#/lib/notifications/notifications', () => ({
  useRequestNotificationsPermission: () => jest.fn(),
}))
jest.mock('#/lib/strings/errors', () => ({
  cleanError: String,
  isNetworkError: () => false,
}))
jest.mock('#/lib/strings/url-helpers', () => ({
  isBlueskyHostedUrl: () => true,
  toNiceHostingUrl: (url: string) => url,
}))
jest.mock('#/lib/verus/requests/genericRequest', () => ({
  createAndSignGenericRequest: () =>
    Promise.resolve({
      request: {toWalletDeeplinkUri: () => 'verus://request'},
      requestIvk: Buffer.alloc(32),
    }),
}))
jest.mock('#/lib/verus/requests/login', () => ({
  generateLoginRequestOrdinals: () =>
    Promise.resolve({ordinals: [], ivk: Buffer.alloc(32)}),
  processLoginResponse: (...args: unknown[]): unknown =>
    mockProcessLoginResponse(...args),
}))
jest.mock('#/state/preferences/used-starter-packs', () => ({
  useSetHasCheckedForStarterPack: () => jest.fn(),
}))
jest.mock('#/state/preferences/verus-service', () => ({
  useVerusService: () => ({verusIdInterface: mockVerusIdInterface}),
}))
jest.mock('#/state/queries/pds-detection', () => ({
  useHostingProvider: () => ({state: {status: 'idle'}}),
}))
jest.mock('#/state/queries/verus/useVerusGetIdentityQuery', () => ({
  useVerusGetIdentity: () => jest.fn(),
}))
jest.mock('#/state/queries/verus/useVerusIdRequestQuery', () => {
  const React = require('react') as typeof import('react')
  return {
    useVerusIdRequestQuery: ({request}: {request: object | null}) => {
      const [response, setResponse] = React.useState<{request: object | null}>()
      React.useEffect(() => {
        mockSendWalletResponse = () => setResponse({request})
      }, [request])
      return {
        data: response?.request === request ? response : undefined,
        error: null,
      }
    },
  }
})
jest.mock('#/state/session', () => ({
  useSession: () => ({accounts: []}),
  useSessionApi: () => ({login: mockLogin}),
}))
jest.mock('#/state/shell/logged-out', () => ({
  useLoggedOutViewControls: () => ({setShowLoggedOut: jest.fn()}),
}))
jest.mock('#/state/shell/post-login-steps', () => ({
  usePostLoginStepsApi: () => ({initialize: mockStartPostLoginSteps}),
}))
jest.mock('#/alf', () => ({
  atoms: new Proxy({}, {get: () => ({})}),
  native: () => ({}),
  useBreakpoints: () => ({gtMobile: false}),
  useTheme: () => ({atoms: {}, palette: {}}),
}))
jest.mock('#/components/Admonition', () => {
  const {Text} = require('react-native') as typeof import('react-native')
  return {
    Admonition: ({children}: {children: React.ReactNode}) => (
      <Text>{children}</Text>
    ),
  }
})
jest.mock('#/components/Button', () => {
  const {Pressable, Text} =
    require('react-native') as typeof import('react-native')
  return {
    Button: ({
      testID,
      label,
      onPress,
    }: {
      testID?: string
      label: string
      onPress?: () => void
    }) => (
      <Pressable
        accessibilityRole="button"
        testID={testID}
        aria-label={label}
        onPress={onPress}
      />
    ),
    ButtonText: Text,
    ButtonIcon: () => null,
  }
})
jest.mock('#/components/Dialog', () => ({
  useDialogControl: () => ({open: jest.fn(), close: jest.fn()}),
}))
jest.mock('#/components/dialogs/EmailDialog/components/TokenField', () => ({
  TokenField: () => null,
}))
jest.mock('#/components/forms/PasswordField', () => {
  const {TextInput} = require('react-native') as typeof import('react-native')
  return {
    PasswordField: (props: React.ComponentProps<typeof TextInput>) => (
      <TextInput {...props} />
    ),
  }
})
jest.mock('#/components/forms/TextField', () => {
  const {TextInput} = require('react-native') as typeof import('react-native')
  return {
    Root: ({children}: {children: React.ReactNode}) => <>{children}</>,
    LabelText: () => null,
    Icon: () => null,
    Input: (props: React.ComponentProps<typeof TextInput>) => (
      <TextInput {...props} />
    ),
  }
})
jest.mock('#/components/forms/Toggle', () => {
  const {Pressable} = require('react-native') as typeof import('react-native')
  return {
    Item: ({
      name,
      value,
      onChange,
    }: {
      name: string
      value: boolean
      onChange: (value: boolean) => void
    }) => (
      <Pressable
        accessibilityRole="checkbox"
        testID={name}
        onPress={() => onChange(!value)}
      />
    ),
    Platform: () => null,
  }
})
jest.mock('#/components/icons/At', () => ({}))
jest.mock('#/components/icons/Chevron', () => ({
  TinyChevronBottom_Stroke2_Corner0_Rounded: () => null,
}))
jest.mock('#/components/icons/Envelope', () => ({}))
jest.mock('#/components/Link', () => ({
  createStaticClick: () => ({}),
  InlineLinkText: () => null,
}))
jest.mock('#/components/Loader', () => ({Loader: () => null}))
jest.mock('#/components/StarterPack/QrCode', () => ({QrCodeInner: () => null}))
jest.mock('#/components/Typography', () => {
  const {Text} = require('react-native') as typeof import('react-native')
  return {Text}
})
jest.mock('../components/ConfirmHostingProviderDialog', () => ({
  ConfirmHostingProviderDialog: () => null,
}))
jest.mock('../components/HostingProviderDialog', () => ({
  HostingProviderDialog: () => null,
}))
jest.mock('../FormContainer', () => ({
  FormContainer: ({children}: {children: React.ReactNode}) => <>{children}</>,
}))

const noop = () => {}

function TestLoginForm() {
  const [error, setError] = useState('')
  return (
    <LoginForm
      error={error}
      serviceUrl="https://bsky.social"
      serviceDescription={{
        did: 'did:web:bsky.social',
        availableUserDomains: ['.bsky.social'],
      }}
      initialHandle=""
      setError={setError}
      setServiceUrl={noop}
      onPressRetryConnect={noop}
      onPressBack={noop}
      onPressForgotPassword={noop}
      onAttemptSuccess={noop}
      onAttemptFailed={noop}
      onPressCreateAccount={noop}
    />
  )
}

async function settle(action: () => void) {
  await act(async () => {
    action()
    await new Promise(resolve => setImmediate(resolve))
  })
}

async function respondFromWallet(
  result: Pick<LoginResponse, 'credentials' | 'credentialError'>,
) {
  mockProcessLoginResponse.mockResolvedValueOnce({
    identity: {identityaddress: 'iAlice', name: 'Alice'},
    encryptionKey: {},
    decryptionKey: Buffer.alloc(32),
    ...result,
  })
  await settle(() => mockSendWalletResponse())
}

/** Leaves the form on the manual sign in, with saving preselected. */
async function failVerusIdLogin() {
  await respondFromWallet({
    credentialError: 'Missing sign in credentials in VerusID response',
  })
  expect(screen.getByTestId('loginUsernameInput')).toBeTruthy()
  expect(mockLogin).not.toHaveBeenCalled()
}

function switchLoginMethod() {
  return settle(() =>
    fireEvent.press(screen.getByTestId('loginMethodSwitchButton')),
  )
}

function getStepTypes() {
  expect(mockStartPostLoginSteps).toHaveBeenCalledTimes(1)
  return mockStartPostLoginSteps.mock.calls[0][0].map(step => step.type)
}

describe('LoginForm post-login steps', () => {
  beforeEach(async () => {
    jest.clearAllMocks()
    mockLogin.mockResolvedValue(undefined)
    render(<TestLoginForm />)
    await settle(noop)
  })

  it('does not offer to update the credentials when a VerusID login succeeds after a failed one', async () => {
    await failVerusIdLogin()

    await switchLoginMethod()
    await respondFromWallet({
      credentials: {username: 'alice.bsky.social', password: 'saved-password'},
    })

    expect(mockLogin).toHaveBeenCalledWith(
      expect.objectContaining({password: 'saved-password'}),
      'LoginForm',
    )
    expect(getStepTypes()).toEqual([
      'check-verusid-account-link',
      'save-encryption-keys',
    ])
  })

  it('offers to update the credentials when a manual login follows a failed VerusID one', async () => {
    await failVerusIdLogin()

    fireEvent.changeText(
      screen.getByTestId('loginUsernameInput'),
      'alice.bsky.social',
    )
    fireEvent.changeText(
      screen.getByTestId('loginPasswordInput'),
      'typed-password',
    )
    await settle(() => fireEvent.press(screen.getByTestId('loginNextButton')))

    expect(getStepTypes()).toEqual([
      'update-verusid-credentials',
      'save-encryption-keys',
    ])
    expect(mockStartPostLoginSteps.mock.calls[0][0][0]).toEqual({
      type: 'update-verusid-credentials',
      password: 'typed-password',
    })
  })

  it('does not offer to remove the link when the box was ticked before switching to a VerusID login', async () => {
    await switchLoginMethod()
    fireEvent.press(screen.getByTestId('removeLinkedVerusID'))
    await switchLoginMethod()
    await respondFromWallet({
      credentials: {username: 'alice.bsky.social', password: 'saved-password'},
    })

    expect(getStepTypes()).toEqual([
      'check-verusid-account-link',
      'save-encryption-keys',
    ])
  })
})
