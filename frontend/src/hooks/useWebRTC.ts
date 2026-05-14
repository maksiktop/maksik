import { useRef, useState, useCallback, useEffect } from 'react'
import type { Participant } from '@/types'

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    {
      urls: [
        'turn:maksiktopik.ru:3478',
        'turn:maksiktopik.ru:3478?transport=tcp',
      ],
      username: 'telemost',
      credential: 'TeleMost2024Secure',
    },
  ],
  iceCandidatePoolSize: 10,
}

interface UseWebRTCProps {
  roomSlug: string
  token: string
  displayName: string
  avatarUrl: string | null
  emoji?: string | null
  nameColor?: string | null
  profileColor?: string | null
}

export function useWebRTC({ roomSlug, token, displayName, avatarUrl, emoji, nameColor, profileColor }: UseWebRTCProps) {
  const [participants, setParticipants] = useState<Map<string, Participant>>(new Map())
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [myId, setMyId] = useState<string>('')
  const [isConnected, setIsConnected] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoOff, setIsVideoOff] = useState(false)
  const [speakingUsers, setSpeakingUsers] = useState<Set<string>>(new Set())

  const wsRef = useRef<WebSocket | null>(null)
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map())
  const localStreamRef = useRef<MediaStream | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const speakingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const updateParticipant = useCallback((userId: string, update: Partial<Participant>) => {
    setParticipants((prev) => {
      const next = new Map(prev)
      const existing = next.get(userId)
      if (existing) {
        next.set(userId, { ...existing, ...update })
      } else {
        next.set(userId, {
          user_id: userId,
          display_name: update.display_name || 'Unknown',
          avatar_url: update.avatar_url || null,
          ...update,
        })
      }
      return next
    })
  }, [])

  const removeParticipant = useCallback((userId: string) => {
    setParticipants((prev) => {
      const next = new Map(prev)
      next.delete(userId)
      return next
    })
    const pc = peersRef.current.get(userId)
    if (pc) {
      pc.close()
      peersRef.current.delete(userId)
    }
  }, [])

  const createPeerConnection = useCallback((remoteId: string, remoteName: string, remoteAvatar: string | null) => {
    if (peersRef.current.has(remoteId)) {
      peersRef.current.get(remoteId)!.close()
    }

    const pc = new RTCPeerConnection(ICE_SERVERS)
    peersRef.current.set(remoteId, pc)

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!)
      })
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          type: 'ice_candidate',
          target_id: remoteId,
          candidate: event.candidate.toJSON(),
        }))
      }
    }

    pc.ontrack = (event) => {
      const stream = event.streams[0]
      if (stream) {
        updateParticipant(remoteId, {
          display_name: remoteName,
          avatar_url: remoteAvatar,
          stream,
        })
      }
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        pc.restartIce()
      }
    }

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') {
        pc.restartIce()
      }
    }

    return pc
  }, [updateParticipant, removeParticipant])

  const startSpeakingDetection = useCallback((stream: MediaStream) => {
    try {
      const audioCtx = new AudioContext()
      const source = audioCtx.createMediaStreamSource(stream)
      const analyser = audioCtx.createAnalyser()
      analyser.fftSize = 512
      source.connect(analyser)
      analyserRef.current = analyser

      const dataArray = new Uint8Array(analyser.frequencyBinCount)
      let wasSpeaking = false

      speakingIntervalRef.current = setInterval(() => {
        analyser.getByteFrequencyData(dataArray)
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length
        const isSpeaking = avg > 15

        if (isSpeaking !== wasSpeaking) {
          wasSpeaking = isSpeaking
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({
              type: 'speaking',
              is_speaking: isSpeaking,
            }))
          }
          if (myId) {
            setSpeakingUsers((prev) => {
              const next = new Set(prev)
              if (isSpeaking) next.add(myId)
              else next.delete(myId)
              return next
            })
          }
        }
      }, 200)
    } catch {
      // AudioContext not available
    }
  }, [myId])

  const connect = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: { echoCancellation: true, noiseSuppression: true },
      })

      localStreamRef.current = stream
      setLocalStream(stream)

      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const wsUrl = `${wsProtocol}//${window.location.host}/ws/room/${roomSlug}`
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        ws.send(JSON.stringify({
          type: 'auth',
          token,
          display_name: displayName,
          avatar_url: avatarUrl,
          emoji: emoji || null,
          name_color: nameColor || null,
          profile_color: profileColor || null,
        }))
        setIsConnected(true)
      }

      ws.onmessage = async (event) => {
        const data = JSON.parse(event.data)

        switch (data.type) {
          case 'room_state': {
            setMyId(data.your_id)
            for (const p of data.participants) {
              if (p.user_id !== data.your_id) {
                updateParticipant(p.user_id, {
                  display_name: p.display_name,
                  avatar_url: p.avatar_url,
                  emoji: p.emoji,
                  name_color: p.name_color,
                  profile_color: p.profile_color,
                })
                // Create offer for existing participants
                const pc = createPeerConnection(p.user_id, p.display_name, p.avatar_url)
                const offer = await pc.createOffer()
                await pc.setLocalDescription(offer)
                ws.send(JSON.stringify({
                  type: 'offer',
                  target_id: p.user_id,
                  sdp: pc.localDescription,
                }))
              }
            }
            startSpeakingDetection(stream)
            break
          }

          case 'peer_joined': {
            updateParticipant(data.user_id, {
              display_name: data.display_name,
              avatar_url: data.avatar_url,
              emoji: data.emoji,
              name_color: data.name_color,
              profile_color: data.profile_color,
            })
            break
          }

          case 'peer_left': {
            removeParticipant(data.user_id)
            break
          }

          case 'offer': {
            const pc = createPeerConnection(data.from_id, data.display_name, data.avatar_url)
            await pc.setRemoteDescription(new RTCSessionDescription(data.sdp))
            const answer = await pc.createAnswer()
            await pc.setLocalDescription(answer)
            ws.send(JSON.stringify({
              type: 'answer',
              target_id: data.from_id,
              sdp: pc.localDescription,
            }))
            break
          }

          case 'answer': {
            const pc = peersRef.current.get(data.from_id)
            if (pc) {
              await pc.setRemoteDescription(new RTCSessionDescription(data.sdp))
            }
            break
          }

          case 'ice_candidate': {
            const pc = peersRef.current.get(data.from_id)
            if (pc && data.candidate) {
              await pc.addIceCandidate(new RTCIceCandidate(data.candidate))
            }
            break
          }

          case 'speaking': {
            setSpeakingUsers((prev) => {
              const next = new Set(prev)
              if (data.is_speaking) next.add(data.user_id)
              else next.delete(data.user_id)
              return next
            })
            break
          }
        }
      }

      ws.onclose = () => {
        setIsConnected(false)
      }
    } catch (err) {
      console.error('Failed to connect:', err)
      throw err
    }
  }, [roomSlug, token, displayName, avatarUrl, emoji, nameColor, profileColor, createPeerConnection, updateParticipant, removeParticipant, startSpeakingDetection])

  const disconnect = useCallback(() => {
    if (speakingIntervalRef.current) {
      clearInterval(speakingIntervalRef.current)
    }
    peersRef.current.forEach((pc) => pc.close())
    peersRef.current.clear()
    wsRef.current?.close()
    localStreamRef.current?.getTracks().forEach((t) => t.stop())
    setLocalStream(null)
    setParticipants(new Map())
    setIsConnected(false)
    setSpeakingUsers(new Set())
  }, [])

  const toggleMute = useCallback(() => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0]
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled
        setIsMuted(!audioTrack.enabled)
      }
    }
  }, [])

  const toggleVideo = useCallback(() => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled
        setIsVideoOff(!videoTrack.enabled)
      }
    }
  }, [])

  useEffect(() => {
    return () => {
      disconnect()
    }
  }, [disconnect])

  return {
    participants,
    localStream,
    myId,
    isConnected,
    isMuted,
    isVideoOff,
    speakingUsers,
    connect,
    disconnect,
    toggleMute,
    toggleVideo,
  }
}
